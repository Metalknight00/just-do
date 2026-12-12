# Methodes de revision : nouvelles matieres (Physique-chimie, SVT,
# Francais, Philosophie), ressources, affichage ordinateur et telephone.
import sys
from cdp import Browser, Report
from outils import J, block_supabase, click, text, start

r = Report()
b = Browser(1280, 900)

NEW = ['phys', 'svt', 'fran', 'philo']


def chips():
    return b.ev("Array.from(document.querySelectorAll('#meth-view .m-chips "
                ".chip')).map(function(c){return c.textContent;})")


def pick(sub):
    click(b, '#meth-view [data-sub="%s"]' % sub)
    b.wait(0.3)


def items():
    return b.ev("Array.from(document.querySelectorAll('#meth-view .m-list "
                ".mi')).map(function(m){return [m.querySelector('.mi-head')"
                ".textContent.trim(), m.querySelector('.mi-in').textContent"
                ".trim().length];})")


def in_row(sub):
    return b.ev("(function(){var c=document.querySelector('#meth-view "
                "[data-sub=\"%s\"]'),w=c.parentNode.getBoundingClientRect(),"
                "x=c.getBoundingClientRect();return x.left>=w.left-1 && "
                "x.right<=w.right+1 && x.right<=innerWidth;})()" % sub)


try:
    block_supabase(b)
    start(b)
    b.ev("setView('meth');true")
    b.wait(0.6)

    print('[Methodes : matieres]')
    ch = chips()
    r.check('9 matieres, les nouvelles comprises', ch == [
        'Maths', 'Physique-chimie', 'SVT', 'Français', 'Philosophie',
        'Langues', 'Histoire-Géo', 'NSI', 'SES'], ch)
    for sub in NEW:
        pick(sub)
        it = items()
        prin = text(b, '#meth-view .m-prin p')
        r.check('%s : principe et 8 methodes, toutes remplies' % sub,
                len(prin) > 40 and len(it) == 8 and
                all(len(t) > 3 and n > 30 for t, n in it),
                [prin[:40]] + [x[0] for x in it])
    pick('svt')
    click(b, '#meth-view .m-list .mi:nth-child(3) .mi-head')
    b.wait(0.4)
    r.check('SVT : « Exploiter un document » s\'ouvre (je vois, je sais...)',
            b.ev("document.querySelector('#meth-view .m-list .mi:nth-child(3)')"
                 ".classList.contains('open')") and 'Je vois' in text(
                b, '#meth-view .m-list .mi:nth-child(3) .mi-in'))
    b.shot('methodes-1-svt')
    pick('philo')
    r.check('choix retenu (Philosophie)', b.ev(
        "JSON.parse(localStorage.getItem('justdo-meth-state')).m") == 'philo')
    b.reload()
    b.wait(0.6)
    b.ev("setView('meth');true")
    b.wait(0.5)
    r.check('... apres rechargement', 'chip on' in b.ev(
        "document.querySelector('#meth-view [data-sub=\"philo\"]').className")
        .replace('chip  on', 'chip on'))

    print('[Ressources]')
    click(b, '#meth-view [data-tab="r"]')
    b.wait(0.4)
    rc = chips()
    r.check('ressources : SVT et Philosophie ajoutees', 'SVT' in rc and
            'Philosophie' in rc, rc)
    for sub, n in (('svt', 3), ('philo', 3)):
        pick(sub)
        links = b.ev("Array.from(document.querySelectorAll('#meth-view a.rl'))"
                     ".map(function(a){return [a.href, a.target, a.rel];})")
        r.check('%s : %d liens, nouvel onglet, sans transmission' % (sub, n),
                len(links) == n and all(
                    h.startswith('https://') and t == '_blank' and
                    'noopener' in rl and 'noreferrer' in rl
                    for h, t, rl in links), links)
    b.shot('methodes-2-ressources-philo')
    click(b, '#meth-view [data-tab="m"]')
    b.wait(0.3)

    print('[Ecran moyen]')
    b.call('Emulation.setDeviceMetricsOverride', {
        'width': 1024, 'height': 800, 'deviceScaleFactor': 1,
        'mobile': False})
    b.wait(0.5)
    r.check('1024 px : toutes les matieres visibles (sur 2 lignes)', all(
        in_row(s) for s in ('maths', 'phys', 'philo', 'nsi', 'ses')))

    print('[Telephone]')
    b.mobile(390, 844)
    b.reload()
    b.wait(0.6)
    b.ev("setView('meth');true")
    b.wait(0.6)
    r.check('la matiere choisie (Philosophie) est visible dans la rangee',
            in_row('philo'))
    pick('ses')
    r.check('SES, au bout de la rangee, aussi', in_row('ses'))
    r.check('rien ne depasse en largeur', b.ev(
        "document.documentElement.scrollWidth") <= 390)
    pick('fran')
    click(b, '#meth-view .m-list .mi:nth-child(3) .mi-head')
    b.wait(0.4)
    b.shot('methodes-3-telephone-francais')

    print('[Anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');true")
    b.reload()
    b.wait(0.6)
    b.ev("setView('meth');true")
    b.wait(0.5)
    ch = chips()
    r.check('EN : noms des matieres', ch[1:5] == [
        'Physics-chem', 'Biology', 'French', 'Philosophy'], ch)
    ok = True
    for sub in NEW:
        pick(sub)
        it = items()
        if len(it) != 8 or not all(n > 30 for _, n in it):
            ok = False
    r.check('EN : 8 methodes remplies par matiere', ok)
    r.check('EN : pas de texte francais oublie', all(
        w not in text(b, '#meth-view') for w in (' le ', ' la ', ' les ')))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
