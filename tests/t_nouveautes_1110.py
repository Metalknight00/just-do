# @parties-5
# Version 1.11.0 : comptes a rebours, succes, « juste 5 minutes », focus repris
# la ou il en etait, ambiances, mode moine, raccourcis, « maths demain 17h »,
# emploi du temps au doigt, retour apres une absence, saisie plus rapide.
# La page croit etre le lundi 4 janvier 2027 a 15:00 ; avance() fait passer le
# temps d'un coup.
import datetime
import os
import re
import subprocess
import sys
from cdp import Browser, Report
from outils import (AVANCE, BASE, DEPART_FAIT, FETE_VUE, J, PUSH_ABO, ROOT, URL,
                    avance, click, fill, has, horloge_le, lire, mock_supabase,
                    partie, plan, text, vis)

r = Report()
errs = []
JOUR = '2027-01-04'

# Note les lecteurs de son crees par la page et la pastille de l'icone
ESPION = r"""
(function () {
  var A = window.Audio;
  window.__sons = [];
  window.Audio = function (s) {
    var a = s === undefined ? new A() : new A(s);
    window.__sons.push(a);
    return a;
  };
  window.Audio.prototype = A.prototype;
  var P = function (n, v) {
    try {
      Object.defineProperty(Navigator.prototype, n, { configurable: true,
        value: function () { sessionStorage.setItem('__pastille', v);
          return Promise.resolve(); } });
    } catch (e) { /* */ }
  };
  P('setAppBadge', '1');
  P('clearAppBadge', '0');
})();
"""


def nb(s):
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


def jr(n, depuis=JOUR):
    """Date il y a n jours."""
    return (datetime.date.fromisoformat(depuis) - datetime.timedelta(days=n)).isoformat()


def met(**k):
    """localStorage['justdo-…'] = …, a donner dans extra."""
    return ''.join("localStorage.setItem('justdo-%s',%s);" % (
        n.replace('_', '-'), J(J(v))) for n, v in k.items())


class Page:
    """Un navigateur neuf, a la date et l'heure choisies."""

    def __init__(self, vue=None, jour=JOUR, heure='15:00', lang='fr', extra='',
                 tel=False, depart=True):
        w, h = (390, 844) if tel else (1280, 900)
        self.b = b = Browser(w, h)
        mock_supabase(b)
        ho = horloge_le(jour).replace(', 15, 0, 0)', ', %d, %d, 0)' % tuple(
            int(x) for x in heure.split(':')))
        for src in (ho, AVANCE, PUSH_ABO, ESPION):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        if tel:
            b.mobile(w, h)
        b.goto(URL)
        b.ev("localStorage.setItem('justdo-lang',%s);"
             "localStorage.setItem('justdo-seen-version','9.9.9');%s%s;true" % (
                 J(lang), (DEPART_FAIT if depart else '') + FETE_VUE, extra or '0'))
        self.recharge()
        if vue:
            self.va(vue)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.b.errors)
        self.b.close()

    def recharge(self, url=None):
        if url:
            self.b.goto(url)
        else:
            self.b.reload()
        self.b.until("!!document.getElementById('rk-chip') && "
                     "!document.getElementById('boot')", 12)
        self.b.wait(0.3)

    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.5)

    def tous(self, sel):
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll(%s)).map(function(e){"
            "return e.innerText.trim();})" % J(sel))]

    def clic(self, sel, t=0.3):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def valide(self, sel='dialog[open] form', t=0.35):
        self.b.ev("document.querySelector(%s).requestSubmit();true" % J(sel))
        self.b.wait(t)

    def lit(self, k):
        return self.b.ev("JSON.parse(localStorage.getItem(%s)||'null')" % J('justdo-' + k))

    def message(self, mot=None, t=6):
        """Attend le petit message du bas (qui contient mot)."""
        if mot:
            self.b.until("(document.querySelector('.jd-toast:not(.out)')||{innerText:''})"
                         ".innerText.indexOf(%s)>=0" % J(mot), t)
        return nb(text(self.b, '.jd-toast:not(.out)'))


# ==========================================================================
if partie(1):
    print('[Comptes a rebours]')
    with Page('home') as pg:
        b = pg.b
        btn = '#hm-cd-slot button'
        r.check('rien de note : deux boutons', pg.tous(btn) == [
            'J\'ai un contrôle', '+ Compte à rebours'], pg.tous(btn))
        pg.clic('#hm-cd-slot [data-cd=""]')
        pg.clic('dialog[open] [data-p="Bac de français"]')
        fill(b, 'dialog[open] [name="date"]', '2027-06-14')
        b.shot('v1110-1-rebours')
        pg.valide()
        r.check('« J-161 · Bac de français »', pg.tous(btn) == [
            'J-161\nBac de français', '+'], pg.tous(btn))
        for nom, d in (('Vacances', '2027-02-06'), ('Brevet blanc', '2027-01-05')):
            pg.clic('#hm-cd-slot .cd-add.sm')
            fill(b, 'dialog[open] [name="name"]', nom)
            fill(b, 'dialog[open] [name="date"]', d)
            pg.valide()
        r.check('les 3 plus proches, dans l\'ordre', pg.tous(btn) == [
            'Demain\nBrevet blanc', 'J-33\nVacances', 'J-161\nBac de français'],
            pg.tous(btn))
        pg.recharge()
        r.check('gardes apres un rechargement', len(pg.tous(btn)) == 3)
        pg.clic('#hm-cd-slot .cd-chip')
        fill(b, 'dialog[open] [name="date"]', JOUR)
        pg.valide()
        r.check('modifie : « Jour J »', pg.tous(btn)[0] == 'Jour J\nBrevet blanc',
                pg.tous(btn))
        pg.clic('#hm-cd-slot .cd-chip')
        pg.clic('dialog[open] [data-x="del"]')
        v = pg.lit('countdown')
        r.check('supprime, et note pour les autres appareils', len(v['list']) == 2 and
                len(v['del']) == 1 and pg.tous(btn)[0] == 'J-33\nVacances', v)
        pg.clic('#hm-cd-slot .cd-add.sm')
        fill(b, 'dialog[open] [name="name"]', 'contrôle de maths')
        fill(b, 'dialog[open] [name="date"]', '2027-01-14')
        pg.clic('dialog[open] [data-x="exam"]')
        v = b.ev("(function(){var e=(document.querySelector('dialog[open] form')||{})"
                 ".elements;return [e.kind.value,e.subject.value,e.date.value];})()")
        r.check('« C\'est un contrôle ? » : la fenetre des controles, deja remplie',
                v == ['test', 'Maths', '2027-01-14'], v)
        pg.valide()
        r.check('le controle compte aussi, avec ses revisions', pg.tous(btn)[0] ==
                'J-10\nContrôle de Maths\nRévisions 0/3', pg.tous(btn))
        b.shot('v1110-2-accueil')

    print('[Date passee : elle s\'en va toute seule]')
    cd = {'at': 1, 'del': {}, 'list': [
        {'id': 'a', 'name': 'Passé', 'date': jr(9), 'ts': 1},
        {'id': 'b', 'name': 'Hier', 'date': jr(1), 'ts': 1},
        {'id': 'c', 'name': '<i>Oral</i>', 'date': jr(-1), 'ts': 1}]}
    with Page('home', extra=met(countdown=cd), lang='en') as pg:
        r.check('seules les dates a venir sont montrees ; un nom reste du texte',
                pg.tous('#hm-cd-slot .cd-chip') == ['Tomorrow\n<i>Oral</i>'],
                pg.tous('#hm-cd-slot .cd-chip'))

    print('[Succes]')
    nuits = {jr(n): {'value': 8.5, 'cat': None, 'ts': 1} for n in range(1, 10)}
    with Page('home', extra=met(data={'sleep': nuits, 'gym': {}, 'prod': {}})) as pg:
        b = pg.b
        ok = b.until("!!localStorage.getItem('justdo-succes')", 8)
        b.wait(2.2)
        r.check('ce qui etait deja fait est range sans fete', ok and not has(b, '.sc-pop')
                and 's7' in pg.lit('succes'), pg.lit('succes'))
        b.ev("goTab('prog');true")
        b.wait(0.6)
        n = text(b, '#pg-succes .sc-n')
        r.check('Progres : « n/21 » et les 3 plus proches', re.match(r'^\d+/21$', n) and
                len(pg.tous('#pg-succes .sc-b')) == 3 and
                pg.tous('#pg-succes .sc-b')[0] == 'Nuits de champion\n9 / 10',
                [n, pg.tous('#pg-succes .sc-b')])
        pg.clic('#pg-succes .sc-more')
        r.check('« Voir les 21 succès »', len(pg.tous('#pg-succes .sc-b')) == 21 and
                len(pg.tous('#pg-succes .sc-b.on')) == int(n.split('/')[0]))
        b.shot('v1110-3-succes')
        pg.va('sleep')
        pg.clic('#fab')
        r.check('nuit proposee : comme d\'habitude, 8 h 30', b.ev('entryVal') == 8.5,
                b.ev('entryVal'))
        pg.clic('#e-save')
        ok = b.until("!!document.querySelector('.sc-pop.show')", 12)
        r.check('10e nuit : « Succès débloqué »', ok and nb(text(
            b, '.sc-pop')).lower() == 'succès débloqué\nnuits de champion' and
            pg.lit('succes')['n10'] == JOUR, text(b, '.sc-pop'))

# ==========================================================================
STAT = "JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}')"
ETAT = "JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')"


def minutes(b):
    return b.ev("[%s.totalMinutes||0,%s.sessions||0]" % (STAT, STAT))


if partie(2):
    print('[Juste 5 minutes, puis jusqu\'au bout]')
    with Page('pomo') as pg:
        b = pg.b
        r.check('proposé tant que rien n\'est lance', text(b, '#p-mini') ==
                'Pas envie ? Fais juste 5 minutes', text(b, '#p-mini'))
        pg.clic('#p-mini')
        s = b.ev(ETAT)
        r.check('5 minutes lancees', s['run'] and s['dur'] == 300 and s['mini'] == 1, s)
        tab = text(b, '#tabbar [data-go="pomo"] span') or b.ev(
            "document.querySelector('#tabbar [data-go=\"pomo\"] span').textContent")
        r.check('le temps restant se voit sous l\'onglet et dans le titre',
                re.match(r'^0?[45]:\d\d$', tab) and tab[:2] in b.ev('document.title') and
                'Focus' in b.ev('document.title'), [tab, b.ev('document.title')])
        avance(b, 301)
        ok = b.until("%s.mini===2" % ETAT, 5)
        r.check('au bout : « Tu continues ? », 5 minutes gardees, pas un pomodoro', ok and
                'Tu continues' in text(b, '.pomo-ask') and minutes(b) == [5, 0] and
                text(b, '#p-toggle').strip().lower() == 'continuer',
                [text(b, '.pomo-ask'), minutes(b), text(b, '#p-toggle')])
        b.shot('v1110-4-cinq-minutes')
        pg.clic('#p-toggle')
        avance(b, 600)
        b.wait(0.5)

        print('[Passer, puis reprendre]')
        pg.clic('#p-skip')
        r.check('« Passer » : les minutes restent, sans compter un pomodoro',
                minutes(b) == [15, 0] and '10 min gardées' in pg.message('gardées') and
                b.ev(ETAT)['mode'] == 'short', [minutes(b), pg.message()])
        pg.clic('.jd-toast button')
        s = b.ev(ETAT)
        r.check('« Reprendre » : la ou il en etait', s['mode'] == 'focus' and s['run'] and
                590 < s['rem'] <= 600, s)
        avance(b, 601)
        b.until("%s.sessions===1" % STAT, 5)
        r.check('jusqu\'au bout : 25 minutes et 1 pomodoro', minutes(b) == [25, 1],
                minutes(b))
        r.check('le total du jour est ecrit', nb(text(b, '.pomo-day')) ==
                'Aujourd\'hui : 25 min · 1 pomodoro', text(b, '.pomo-day'))
        r.check('minuteur arrete : l\'onglet reprend son nom', b.ev(
            "document.querySelector('#tabbar [data-go=\"pomo\"] span').textContent") ==
            'Focus')

        print('[Focus laisse en pause jusqu\'au lendemain]')
        pg.clic('#pomo-view [data-m="focus"]')
        pg.clic('#p-toggle')
        avance(b, 420)
        b.wait(0.4)
        pg.clic('#p-toggle')
        avance(b, 86400)
        pg.recharge()
        d = b.ev(STAT + '.minByDay')
        r.check('ses 7 minutes comptent pour hier, et on repart sur un focus entier',
                d.get(JOUR) == 32 and not d.get(jr(-1)) and b.ev(ETAT)['rem'] == 1500,
                [d, b.ev(ETAT)])

        print('[Fini pendant qu\'on est ailleurs]')
        pg.va('pomo')
        pg.clic('#p-toggle')
        pg.va('home')
        avance(b, 1501)
        m = pg.message('Focus terminé', 12)
        r.check('le message arrive la ou on est, avec la suite', 'Lancer la pause' in m, m)

    print('[Ambiance]')
    sons = ("performance.getEntriesByType('resource').map(function(x){return x.name;})"
            ".filter(function(x){return /sons\\//.test(x);})"
            ".map(function(x){return x.split('/').pop();})")
    joue = ("window.__sons.filter(function(a){return !a.paused && "
            "a.src.indexOf('blob:')===0;}).length")
    with Page('pomo') as pg:
        b = pg.b
        r.check('aucun son telecharge d\'avance', b.ev(sons) == [], b.ev(sons))
        pg.clic('[data-fx="amb"]')
        r.check('9 choix, « Aucune » au depart', pg.tous('dialog[open] .amb-o') == [
            'Aucune', 'Pluie', 'Vagues', 'Rivière', 'Forêt', 'Feu de bois', 'Café',
            'Bruit brun', 'Bruit blanc'] and pg.tous('dialog[open] .amb-o.on') == ['Aucune'],
            pg.tous('dialog[open] .amb-o'))
        pg.clic('dialog[open] [data-k="pluie"]')
        ok = b.until(joue + '===1', 8)
        r.check('« Pluie » : ce son seulement, et on l\'entend', ok and b.ev(sons) ==
                ['pluie.mp3'], b.ev(sons))
        fort = ("Math.max.apply(null,window.__sons.map(function(a){"
                "return a.paused?0:a.volume;}))")
        fill(b, 'dialog[open] .amb-v input', '40')
        r.check('le volume suit (apres le fondu)', b.until(
            "Math.abs(%s-0.16)<0.02" % fort, 4), b.ev(fort))
        b.shot('v1110-5-ambiance')
        pg.clic('dialog[open] [data-x]')
        r.check('fenetre fermee, rien ne tourne : le son s\'arrete', b.until(
            joue + '===0', 4) and text(b, '[data-fx="amb"]') == 'Pluie')
        pg.clic('#p-toggle')
        ok = b.until(joue + '===1', 5)
        pg.clic('#p-toggle')
        r.check('il part avec le focus et s\'arrete a la pause', ok and
                b.until(joue + '===0', 4))
        pg.clic('[data-fx="amb"]')
        pg.clic('dialog[open] [data-k="brun"]')
        r.check('« Bruit brun » : fabrique sur place, rien a telecharger', b.until(
            joue + '===1', 8) and b.ev(sons) == ['pluie.mp3'], b.ev(sons))
        pg.clic('dialog[open] [data-k=""]')
        pg.clic('dialog[open] [data-x]')
        r.check('« Aucune »', b.until(joue + '===0', 4) and
                text(b, '[data-fx="amb"]') == 'Ambiance')
    with Page('pomo', extra=met(pomo_settings={'noise': 'brown', 'noiseVol': 40})) as pg:
        r.check('l\'ancien « bruit de fond » des reglages est garde', text(
            pg.b, '[data-fx="amb"]') == 'Bruit brun', text(pg.b, '[data-fx="amb"]'))

    print('[Mode moine]')
    cache = ("localStorage.setItem('__hidden','%s');document.dispatchEvent("
             "new Event('visibilitychange'));true")
    with Page('pomo') as pg:
        b = pg.b
        pg.clic('[data-fx="moine"]')
        r.check('il explique ce qu\'il fait', 'chaque sortie de l\'app compte' in
                pg.message('Mode moine'), pg.message())
        pg.clic('#p-mini')
        b.ev(cache % '1')
        b.wait(0.2)
        b.ev(cache % '0')
        r.check('une sortie : comptee, et dite au retour', 'Sortie n° 1' in pg.message(
            'Sortie') and text(b, '.fx-out') == '1 sortie', [pg.message(), text(b, '.fx-out')])
        pg.clic('#p-reset')
        pg.clic('#p-toggle')
        r.check('nouveau focus : on repart de zero', text(b, '.fx-out') == '0 sortie',
                text(b, '.fx-out'))
        avance(b, 1501)
        ok = b.until("!!document.querySelector('.fx-perfect.show')", 12)
        r.check('zero sortie : « Focus parfait »', ok and 'Ton premier.' in text(
            b, '.fx-perfect') and pg.lit('focus-parfait') == 1, text(b, '.fx-perfect'))
        b.shot('v1110-6-moine')

# ==========================================================================
if partie(3):
    print('[Raccourcis de l\'icone]')
    man = __import__('json').loads(lire('manifest.json'))
    ra = [(x['short_name'], x['url'].split('?')[1]) for x in man['shortcuts']]
    r.check('appui long : 4 raccourcis', ra == [
        ('Focus', 'a=focus'), ('Noter', 'a=noter'), ('Tâche', 'a=tache'),
        ('Journée', 'a=jour')], ra)
    with Page() as pg:
        b = pg.b
        vue = ("(Array.from(document.querySelectorAll('main > section')).find(function(x){"
               "return !x.classList.contains('hidden');})||{}).id")
        pg.recharge(URL + '?a=focus')
        r.check('« Lancer un focus »', b.until("%s.run===true" % ETAT, 6) and
                b.ev(vue) == 'pomo-view' and '?' not in b.ev('location.href'),
                b.ev('location.href'))
        pg.recharge(URL + '?a=tache')
        r.check('« Ajouter une tâche » : on peut taper tout de suite', b.until(
            "!!document.activeElement.closest('#plan-view .pl-quick')", 6) and
            b.ev(vue) == 'plan-view' and plan(b)['mode'] == 'list')
        pg.recharge(URL + '?a=noter')
        r.check('« Noter ma journée »', b.until(
            "document.getElementById('entry-dlg').open", 6))
        b.ev("document.getElementById('entry-dlg').close();true")
        pg.recharge(URL + '?a=jour')
        r.check('« Ma journée »', b.until(vue + "==='plan-view'", 6))

        print('[Raccourcis du clavier]')
        b.ev("%s.run && JustDoPomo.toggle();true" % ETAT)
        suite = []
        for k in '1234':
            b.key(k, 'Digit' + k, 48 + int(k))
            b.wait(0.35)
            suite.append(b.ev(vue))
        r.check('1 a 4 : les onglets', suite[0] == 'home-view' and suite[2] == 'pomo-view'
                and len(set(suite)) == 4, suite)
        b.key('f', 'KeyF', 70)
        b.wait(0.3)
        b.call('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': ' ', 'code': 'Space',
                                          'windowsVirtualKeyCode': 32, 'text': ' '})
        b.wait(0.3)
        r.check('F puis Espace : le focus part', b.ev(ETAT + '.run') is True)
        b.key('?', 'Slash', 191)
        b.wait(0.3)
        r.check('? : l\'aide', 'Raccourcis clavier' in text(b, 'dialog[open]') and
                len(pg.tous('dialog[open] kbd')) == 7, pg.tous('dialog[open] kbd'))
        b.shot('v1110-7-raccourcis')
        pg.clic('dialog[open] button.primary')
        b.key('p', 'KeyP', 80)
        b.wait(0.5)
        r.check('P : Planifier', b.ev(vue) == 'plan-view')
        b.key('n', 'KeyN', 78)
        b.wait(0.4)
        r.check('N : noter', b.ev("document.getElementById('entry-dlg').open"))
        b.key('1', 'Digit1', 49)
        b.wait(0.2)
        r.check('fenetre ouverte : les raccourcis attendent', b.ev(vue) == 'plan-view')
        b.ev("document.getElementById('entry-dlg').close();true")
    with Page(extra=met(data={'sleep': {jr(1): {'value': 8, 'cat': None, 'ts': 1}},
                              'gym': {}, 'prod': {}})) as pg:
        b = pg.b
        r.check('journee pas encore gagnee : pastille sur l\'icone', b.until(
            "sessionStorage.getItem('__pastille')==='1'", 6))
        pg.va('gym')
        pg.clic('#fab')
        pg.clic('#e-save')
        r.check('... effacee a la premiere action', b.until(
            "sessionStorage.getItem('__pastille')==='0'", 6))

    print('[« maths demain 17h »]')
    FR = [('maths demain 17h', 'maths', '2027-01-05', 1020, None),
          ('DM de physique pour vendredi', 'DM de physique', '2027-01-08', None, None),
          ('dentiste mercredi de 14h à 15h30', 'dentiste', '2027-01-06', 840, 930),
          ('anglais 8 février 10h30', 'anglais', '2027-02-08', 630, None),
          ('réviser 2h', 'réviser 2h', JOUR, None, None),
          ('rendre le dossier avant 18h', 'rendre le dossier avant 18h', JOUR, None, None),
          ('après-demain footing 7h', 'footing', '2027-01-06', 420, None),
          ('exposé dans 3 jours', 'exposé', '2027-01-07', None, None)]
    EN = [('maths tomorrow 5pm', 'maths', '2027-01-05', 1020, None),
          ('essay for friday', 'essay', '2027-01-08', None, None),
          ('dentist jan 20 2pm-3:30pm', 'dentist', '2027-01-20', 840, 930),
          ('lab friday 11am to 1pm', 'lab', '2027-01-08', 660, 780),
          ('chess wednesday 2-4pm', 'chess', '2027-01-06', 840, 960)]
    for lang, cas in (('fr', FR), ('en', EN)):
        with Page('plan', lang=lang) as pg:
            b = pg.b
            pg.clic('#plan-view [data-act="mode"][data-v="list"]')
            lu = []
            for t, *_ in cas:
                fill(b, '#plan-view .pl-quick input[name="q"]', t)
                b.wait(0.05)
                lu.append(nb(text(b, '#plan-view .pl-quick-read')))
                b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
                b.wait(0.15)
            vu = [(x['title'], k, x['start'], x['end']) for k, l in
                  plan(b)['agenda'].items() for x in l]
            for t, titre, k, a, z in cas:
                ok = any(v[0].lower() == titre.lower() and v[1:3] == (k, a) and
                         (z is None or v[3] == z) for v in vu)
                r.check('« %s »' % t, ok, [v for v in vu if v[0][:4].lower() ==
                                           titre[:4].lower()])
            if lang == 'fr':
                r.check('ce qui est compris s\'affiche avant de valider', 'Demain' in lu[0]
                        and '17:00' in lu[0] and lu[4] == '', lu)

# ==========================================================================
if partie(4):
    print('[Emploi du temps au doigt]')
    with Page('plan') as pg:
        b = pg.b
        pg.clic('#plan-view [data-act="mode"][data-v="plan"]')
        pg.clic('#plan-view [data-act="manual"]', 0.8)
        pal = pg.tous('.gr-pal button')
        r.check('grille vide : gomme, « Cours » deja pris', pal[0] == 'Gomme' and
                'Cours' in pal and pg.tous('.gr-pal button.on') == ['Cours'] and
                not has(b, '.gr-b'), [pal, pg.tous('.gr-pal button.on')])

        def appuie(sel):
            x, y = b.ev("(function(){var e=document.querySelector(%s);"
                        "e.scrollIntoView({block:'center'});var q=e.getBoundingClientRect();"
                        "return [q.left+q.width/2,q.top+q.height/2];})()" % J(sel))
            for t in ('mousePressed', 'mouseReleased'):
                b.call('Input.dispatchMouseEvent', {
                    'type': t, 'x': x, 'y': y, 'button': 'left', 'clickCount': 1})
            b.wait(0.4)
        case = '.gr-c[data-d="%d"][data-p="%d"]'
        appuie(case % (0, 1))
        appuie(case % (0, 2))
        appuie(case % (2, 3))
        r.check('un toucher par heure ; deux heures de suite se collent',
                len(pg.tous('.gr-b')) == 2, pg.tous('.gr-b'))
        mat = next((x for x in pal if x.startswith('Math')), None)
        r.check('des matieres sont proposees', mat is not None, pal)
        b.ev("(function(){Array.from(document.querySelectorAll('.gr-pal button')).find("
             "function(x){return x.innerText.trim()===%s;}).click();return true;})()" % J(mat))
        b.wait(0.2)
        appuie('.gr-b')
        r.check('une matiere choisie remplace « Cours »', mat in [
            x.split('\n')[0] for x in pg.tous('.gr-b')], pg.tous('.gr-b'))
        b.shot('v1110-8-grille')
        pg.clic('#plan-view [data-act="saveReview"]', 0.6)
        pg.clic('#plan-view [data-act="generate"]', 1.0)
        c = plan(b)['timetable']['classes']
        r.check('enregistre, et la journee se construit autour', len(c) >= 2 and
                {x['day'] for x in c} == {0, 2} and mat in [x['subject'] for x in c] and
                has(b, '#plan-view .pl-sc-board'), c)

    print('[Accueil : les cartes qui servent, une a la fois]')
    fait = {'value': 8, 'cat': None, 'ts': 1}

    def donnees(*jours):
        return met(data={'sleep': {jr(n): fait for n in jours}, 'gym': {}, 'prod': {}})
    with Page('home', extra=donnees(12, 13, 14, 15)) as pg:
        b = pg.b
        c = nb(text(b, '#hm-top-slot'))
        r.check('apres une absence : « Te revoilà », sans reproche', 'Te revoilà.' in c and
                'Pas besoin de rattraper' in c and 'Record à battre : 4 jours' in c, c)
        b.shot('v1110-9-retour')
        pg.clic('#hm-top-slot [data-mini]', 0.6)
        r.check('5 minutes de focus en un toucher', b.ev(ETAT)['run'] and
                b.ev(ETAT)['dur'] == 300 and vis(b, '#pomo-view'))
    with Page('home', extra=donnees(2, 3)) as pg:
        c = nb(text(pg.b, '#hm-top-slot'))
        r.check('hier rate : « Pas deux fois »', 'Pas deux fois' in c, c)
    with Page('home', extra=donnees(1, 2, 3, 4), heure='21:30') as pg:
        b = pg.b
        c = nb(text(b, '#hm-top-slot'))
        r.check('le soir, serie en danger : le temps qui reste', 'Ta série de 4 jours '
                't\'attend' in c and 'Encore 2 h 30 avant minuit' in c, c)
        pg.clic('#hm-top-slot [data-log]', 0.4)
        pg.clic('#e-save', 0.8)
        r.check('une action : la carte s\'en va, la ligne « deja note » arrive',
                not text(b, '#hm-top-slot').strip() and '8 h de sommeil' in nb(
                    text(b, '#hm-log-slot .hm-done')), text(b, '#hm-log-slot'))
        w = b.ev("Array.from(document.querySelectorAll('[data-home=sleep] .hm-wk i'))"
                 ".map(function(x){return x.className;})")
        r.check('les 7 derniers jours en couleurs', len(w) == 7 and 'now' in w[-1] and
                [x.split()[0] for x in w] == ['c-n'] * 2 + ['c-gd'] * 5, w)

    print('[Saisie plus rapide]')
    with Page('home', extra=donnees(3, 4)) as pg:
        b = pg.b
        pg.clic('#hm-log-slot [data-log="sleep"]')
        r.check('nuit nommee, « Hier » et « Aujourd\'hui »', nb(text(b, '#e-date')) ==
                'Nuit du 3 au 4 janvier' and pg.tous('#e-day button') == [
                    'Hier', 'Aujourd\'hui'], [text(b, '#e-date'), pg.tous('#e-day button')])
        fill(b, '#e-bed', '23:15')
        fill(b, '#e-up', '07:00')
        r.check('couche a 23:15, leve a 7:00 : 7 h 45', b.ev('entryVal') == 7.75,
                b.ev('entryVal'))
        pg.clic('#e-day [data-day="%s"]' % jr(1))
        r.check('hier oublie : un toucher', nb(text(b, '#e-date')) ==
                'Nuit du 2 au 3 janvier', text(b, '#e-date'))
        pg.clic('#e-save', 0.6)
        r.check('... note pour hier', jr(1) in pg.lit('data')['sleep'],
                sorted(pg.lit('data')['sleep']))
        pg.clic('#hm-log-slot [data-log="gym"]')
        pg.clic('#e-cats .e-add')
        fill(b, '#e-cats .e-new', 'Escalade')
        b.key('Enter', 'Enter', 13)
        b.wait(0.3)
        r.check('un sport qui manque s\'ajoute sur place', 'Escalade' in pg.tous(
            '#e-cats .chip.on'), pg.tous('#e-cats .chip.on'))
        pg.clic('#e-save', 0.8)
        g = pg.lit('data')['gym'][JOUR]
        noms = {x['id']: x['name'] for x in pg.lit('cfg')['sessions']}
        r.check('... et compte', 'Escalade' in [noms.get(x) for x in
                g.get('cats', [g['cat']])], [g, noms])
        pg.va('gym')
        pg.clic('.cell[data-k="%s"]' % JOUR)
        pg.clic('#e-del', 0.5)
        vide = JOUR not in pg.lit('data')['gym']
        ms = pg.message('Annuler')
        pg.clic('.jd-toast button', 0.5)
        r.check('supprimee par erreur : « Annuler » la remet', vide and
                pg.lit('data')['gym'][JOUR].get('cat') == g['cat'], ms)

    print('[Le voeu : « Plus tard » 1, 3, puis 7 jours]')
    H = 3600 * 1000
    base = int(datetime.datetime(2027, 1, 4, 15, 0).timestamp() * 1000)

    def demande(n, jours):
        v = '%s' % J(J({'n': n, 'at': base - jours * 24 * H}))
        with Page('home', extra="localStorage.setItem('justdo-voeu-tard',%s);" % v) as p:
            return p.b.until("!!document.getElementById('voeu-ov')", 5)
    r.check('le lendemain : oui ; apres deux fois : pas encore', demande(1, 1) and
            not demande(2, 1))
    r.check('apres 3 jours, puis 7 : oui ; entre-temps : non', demande(2, 3) and
            not demande(3, 5) and demande(3, 7))

# ==========================================================================
if partie(5):
    print('[Premier lancement : la premiere victoire en 5 minutes]')
    with Page('home', depart=False) as pg:
        b = pg.b
        r.check('simple ou complet ?', b.until("!!document.querySelector('#dp-ov.show .mn-choix')", 8))
        pg.clic('#dp-ov [data-mode="tout"]', 0.6)
        r.check('etape 1 : le voeu', b.until("!!document.getElementById('voeu-ov')", 8) and
                'Étape 1 sur 3'.lower() in text(b, '#voeu-ov .voeu-kicker').lower())
        pg.clic('#voeu-ov [data-later]', 0.8)
        b.until("!!document.querySelector('#dp-ov [data-goal]')", 5)
        pg.clic('#dp-ov [data-goal="prod"]', 0.3)
        r.check('etape 3 : « Lancer 5 minutes »', text(b, '#dp-ov [data-go]') ==
                'Lancer 5 minutes', text(b, '#dp-ov'))
        pg.clic('#dp-ov [data-go]', 1.0)
        r.check('le minuteur part pour 5 minutes', b.ev(ETAT)['run'] and
                b.ev(ETAT)['dur'] == 300, b.ev(ETAT))

    print('[Rien vers l\'exterieur, rien vers l\'auteur d\'origine]')
    with Page('home') as pg:
        b = pg.b
        for v in ('plan', 'pomo', 'prog', 'sleep', 'gym', 'prod', 'board', 'meth',
                  'settings', 'home'):
            pg.va(v)
        ext = b.ev("performance.getEntriesByType('resource').map(function(x){"
                   "return x.name;}).filter(function(x){return x.indexOf(location.origin)"
                   "!==0 && !/^(blob|data):/.test(x);})")
        r.check('toutes les pages : aucun fichier demande ailleurs', ext == [], ext)
        liens = b.ev("Array.from(document.querySelectorAll('a[href]')).map(function(x){"
                     "return x.href;}).filter(function(x){return x.indexOf(location.origin)"
                     "!==0;})")
        r.check('... aucun lien vers un autre site', liens == [], liens)
        r.check('pas de mesure d\'audience', b.ev("typeof window.jdTrack") == 'undefined')
    fic = sorted({f for f in subprocess.run(
        ['git', '-C', ROOT, 'ls-files'], capture_output=True, text=True,
        encoding='utf-8').stdout.split('\n')
        if re.search(r'\.(js|css|html|json|txt)$', f) and not f.startswith('tests/')
        and os.path.exists(os.path.join(ROOT, f))})
    # discord.gg/xxxxxxx : l'exemple d'un commentaire de app.js, pas un lien
    INTERDIT = re.compile(r'road-to-x|goatcounter|gc\.zgo\.at|jdTrack|'
                          r'discord\.com|discord\.gg/(?!xxxxxxx)|'
                          r'tiktok\.com|instagram\.com|ydkjxejhfwfxqjyxxfey', re.I)
    vus = [(f, m) for f in fic for m in INTERDIT.findall(lire(f))]
    r.check('fichiers du site : ni lien ni nom de l\'auteur (sauf l\'adresse a '
            'reconnaitre dans compte.js)', len(fic) > 40 and vus == [
                ('compte.js', 'ydkjxejhfwfxqjyxxfey')], vus)

    print('[Hors ligne]')
    sw = lire('sw.js')
    assets = re.findall(r"'\./([^']*)'", sw.split('];')[0])
    page = re.findall(r'(?:src|href)="([\w.-]+\.(?:js|css))(?:\?[^"]*)?"', lire('index.html'))
    r.check('chaque script et style de la page est garde hors ligne',
            len(page) > 30 and not [x for x in page if x not in assets],
            [x for x in page if x not in assets])
    with Page('pomo') as pg:
        b = pg.b
        abs_ = b.ev("(async function(l){var o=[];for(var i=0;i<l.length;i++){var x=await "
                    "fetch(l[i]||'./');if(!x.ok) o.push(l[i]);}return o;})(%s)" % J(assets))
        r.check('... et existe', abs_ == [], abs_)
        # (b.reload() force un vrai rechargement, sans le service hors ligne)
        b.until("navigator.serviceWorker.getRegistration().then(function(x){"
                "return !!(x&&x.active);})", 15)
        pg.recharge(URL)
        pg.va('pomo')
        r.check('le service hors ligne est en place', b.until(
            "!!navigator.serviceWorker.controller", 10))
        pg.clic('[data-fx="amb"]')
        pg.clic('dialog[open] [data-k="vagues"]')
        ok = b.until("(async function(){var c=await caches.open('justdo-sons-1');"
                     "return !!(await c.match('sons/vagues.mp3'));})()", 8)
        r.check('un son ecoute une fois est garde hors ligne', ok)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
