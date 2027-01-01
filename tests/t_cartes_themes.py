# Cartes de revision rangees par theme (cartes-themes.js). Le theme est la
# matiere du paquet, qui existait deja : rien de nouveau dans la base. Sans
# theme, la liste est celle d'avant.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import sys
from cdp import Report
from outils import J, fill, has
from outils_cartes import C, Page, errs, nb, note

r = Report()


def cree(pg, *L):
    """(nom, theme, nombre de cartes)"""
    pg.b.ev("(async()=>{const D=%s,e=await D.lire();for(const [n,s,k] of %s){const p=await D.paquet(e,{name:n,subj:s,"
            "chap:'Ch. 1'});if(k) await D.ajouter(e,p.id,Array.from({length:k},(_,i)=>({q:n+' q'+i,a:'a'+i})));}"
            "return true;})()" % (C, J(L)))
    pg.va('home')
    pg.va('cartes')


def blocs(b):
    """[theme, plie, [paquets]]"""
    return b.ev("Array.from(document.querySelectorAll('.fct')).map(s=>[s.querySelector('h4 b').textContent,"
                "s.querySelector('.fc-decks').hidden,Array.from(s.querySelectorAll('.fc-deck b')).map(x=>x.textContent)])")


def themes(pg):
    return {x['name']: x['subj'] for x in pg.base()['decks']}


def coche(b, *noms):
    b.ev("Array.from(document.querySelectorAll('.fct-dlg .fc-maj')).forEach(l=>{if(%s.includes(l.innerText.trim()))"
         "l.querySelector('input').click();});true" % J(noms))


def bouton(pg):
    return pg.t('.fct-dlg .primary')


def deborde(b, ou):
    # le glissement entre deux onglets est fini (long quand le PC est charge)
    b.until("!document.getAnimations().some(a=>a.playState==='running'&&a.effect.target&&a.effect.target.contains("
            "document.querySelector(%s)))" % J(ou), 5)
    return b.ev("(()=>{const R=Array.from(document.querySelectorAll(%s)).pop();return Array.from(R.querySelectorAll('*'))"
                ".filter(e=>{const s=getComputedStyle(e),q=e.getBoundingClientRect();return q.width&&!e.closest('svg')&&"
                "(q.right>innerWidth+1||q.left<-1||(s.textOverflow!=='ellipsis'&&s.display!=='inline'&&!/INPUT|SELECT/"
                ".test(e.tagName)&&e.scrollWidth>e.clientWidth+1));}).map(e=>(e.className||e.tagName)+' '+(e.innerText||'')"
                ".slice(0,30));})()" % J(ou))


GEO = [('Geo %d' % i, '', 2) for i in range(1, 6)]

print('[Ranger, replier, annuler]')
with Page() as pg:
    b = pg.b
    cree(pg, *GEO)
    r.check('sans theme : une simple liste de 5 paquets, comme avant', blocs(b) == [] and
            b.ev("document.querySelectorAll('.fc > .fc-decks .fc-deck').length") == 5)
    cartes = pg.base()['cards']
    pg.clic('[data-th="ranger"]')
    r.check('rien de coche : rien a faire', b.ev("document.querySelector('.fct-dlg .primary').disabled"))
    coche(b, 'Tous les paquets')
    r.check('tout cocher, sans nom : toujours rien a faire', b.ev("document.querySelector('.fct-dlg .primary').disabled"))
    fill(b, '.fct-dlg [name="th"]', '  Géographie ')
    r.check('le bouton dit ce qu\'il va faire', bouton(pg) == 'Ranger 5 paquets', bouton(pg))
    pg.valide(0.6)
    r.check('5 paquets ranges d\'un coup', blocs(b) == [['Géographie', False, ['Geo %d' % i for i in range(1, 6)]]], blocs(b))
    r.check('les cartes n\'ont pas bouge, chapitre garde', pg.base()['cards'] == cartes and
            all(x['chap'] == 'Ch. 1' for x in pg.base()['decks']))
    b.ev("Array.from(document.querySelectorAll('button')).filter(x=>x.textContent.trim()==='Annuler').pop().click();true")
    b.wait(0.5)
    r.check('annuler : comme avant', blocs(b) == [] and set(themes(pg).values()) == {''}, themes(pg))

    cree(pg, ('Cellule', 'SVT', 3), ('Génétique', 'svt', 1), ('Divers', '', 1))
    x = blocs(b)
    r.check('SVT et svt : un seul theme ; sans theme a la fin', [y[0] for y in x] == ['SVT', 'Sans thème'] and
            x[0][2] == ['Cellule', 'Génétique'] and len(x[1][2]) == 6, x)
    pg.clic('[data-th="ranger"]')
    coche(b, 'Geo 1', 'Geo 2', 'Geo 3')
    r.check('une partie du bloc cochee : case du bloc entre les deux',
            b.ev("document.querySelector('.fct-dlg [data-tous]').indeterminate"))
    fill(b, '.fct-dlg [name="th"]', 'geographie')
    pg.valide(0.5)
    pg.clic('[data-th="ranger"]')
    coche(b, 'Geo 4', 'Geo 5')
    fill(b, '.fct-dlg [name="th"]', 'GÉOGRAPHIE')
    pg.valide(0.5)
    r.check('un theme ecrit autrement reprend le nom existant', themes(pg)['Geo 4'] == 'geographie', themes(pg))
    pg.clic('[data-th="ranger"]')
    coche(b, 'geographie')
    fill(b, '.fct-dlg [name="th"]', 'Géographie')
    pg.valide(0.5)
    r.check('tout le theme coche : il change de nom', [y[0] for y in blocs(b)] == ['Géographie', 'SVT', 'Sans thème'], blocs(b))
    pg.clic('[data-th="ranger"]')
    coche(b, 'Génétique')
    r.check('champ vide : « Retirer du thème »', bouton(pg) == 'Retirer du thème', bouton(pg))
    pg.clic('.fct-dlg [data-puce="SVT"]')
    r.check('un theme existant se choisit d\'un appui', b.ev("document.querySelector('.fct-dlg [name=th]').value") == 'SVT' and
            bouton(pg) == 'Ranger 1 paquet', bouton(pg))
    b.shot('themes-pc-ranger')
    pg.ferme()

    pg.clic('.fct[data-theme="svt"] [data-th="plier"]')
    r.check('replier', [y[1] for y in blocs(b)] == [False, True, False], blocs(b))
    b.shot('themes-pc')
    pg.recharge()
    pg.va('cartes')
    r.check('... retenu apres rechargement', [y[1] for y in blocs(b)] == [False, True, False], blocs(b))
    r.check('... mais seulement pour ce compte', b.ev("JSON.parse(localStorage.getItem('justdo-cartes-plies')).o") == 'local')

    print('[Ajouter au bon endroit]')
    pg.clic('.fct[data-theme="svt"] [data-th="plus"]')
    r.check('le « + » d\'un theme le remplit', b.ev("document.querySelector('dialog[open] [name=subj]').value") == 'SVT')
    fill(b, 'dialog[open] [name="name"]', 'Volcans')
    pg.valide(0.6)
    pg.ferme()
    x = blocs(b)[1]
    r.check('le paquet y est, et le theme se rouvre', x[1] is False and 'Volcans' in x[2], x)
    pg.clic('[data-a="import"]')
    fill(b, 'dialog[open] [name="txt"]', 'Mot ; Sens')
    fill(b, 'dialog[open] [name="nom"]', 'Vocabulaire')
    fill(b, 'dialog[open] [name="th"]', 'Anglais')
    b.wait(0.4)
    r.check('les paquets du choix sont ranges par theme', b.ev("Array.from(document.querySelectorAll('dialog[open] optgroup'))"
            ".map(x=>x.label)") == ['Géographie', 'SVT', 'Sans thème'])
    pg.valide(0.7)
    r.check('liste collee : nouveau paquet dans son theme', themes(pg).get('Vocabulaire') == 'Anglais' and
            blocs(b)[0][0] == 'Anglais', themes(pg))
    pg.clic('[data-a="import"]')
    b.ev("(()=>{const s=document.querySelector('dialog[open] [name=k]');s.selectedIndex=0;s.dispatchEvent(new Event("
         "'change',{bubbles:true}));})();true")
    r.check('paquet existant : ni nom ni theme demandes', b.ev(
        "document.querySelector('dialog[open] [name=th]').hidden&&document.querySelector('dialog[open] [name=nom]').hidden"))
    pg.ferme()

print('[Reviser un theme]')
with Page() as pg:
    b = pg.b
    cree(pg, ('Cellule', 'SVT', 2), ('Génétique', 'SVT', 1), ('Dates', 'Histoire', 2))
    r.check('le nombre du theme', pg.t('.fct[data-theme="svt"] [data-th="rev"]').split() == ['Réviser', '3'],
            pg.t('.fct[data-theme="svt"]'))
    pg.clic('.fct[data-theme="svt"] [data-th="rev"]', 0.6)
    vues = []
    for _ in range(3):
        vues.append(pg.t('.fc-face > small'))
        note(pg, 4)
    r.check('seulement ses paquets', all('Cellule' in v or 'Génétique' in v for v in vues), vues)
    r.check('a la fin, il dit ce qui reste ailleurs', 'Il reste 2 cartes' in pg.t('.fc-fin'), pg.t('.fc-fin'))
    pg.ferme()
    r.check('theme fini : plus de bouton, l\'autre garde le sien', not has(b, '.fct[data-theme="svt"] [data-th="rev"]') and
            has(b, '.fct[data-theme="histoire"] [data-th="rev"]'))

print('[Limite du jour]')
with Page() as pg:
    cree(pg, ('A', 'Un', 15), ('B', 'Un', 15))
    x = pg.t('.fct [data-th="rev"]').split()[-1]
    r.check('30 nouvelles cartes, 20 par jour : 20, pas 30', x == '20' and nb(pg.t('.fc-n')) == '20', x)

print('[Noms bizarres]')
with Page() as pg:
    b = pg.b
    cree(pg, ('X', '<img src=x onerror=alert(1)>"\'', 1), ('Y', '日本', 1), ('Z', '!!!', 1))
    r.check('pas lus comme du code, tous separes', len(blocs(b)) == 3 and not has(b, '.fct img') and
            b.ev('window.__dit.length') == 0, blocs(b))
    b.ev("document.querySelectorAll('.fct [data-th=plier]').forEach(x=>x.click());true")
    r.check('tous se replient', all(x[1] for x in blocs(b)), blocs(b))

for lang in ('fr', 'en'):
    print('[Telephone, %s]' % lang)
    for w, h in ((390, 844), (320, 640)):
        with Page(lang=lang, tel=(w, h)) as pg:
            b = pg.b
            cree(pg, *GEO)
            long = 'Un nom de thème vraiment très long, pour voir ce qui dépasse'[:60]
            cree(pg, ('Cellule', long, 30), *[('P%d' % i, 'Thème %d' % i, 1) for i in range(12)])
            x = deborde(b, '#cartes-view')
            r.check('%d : rien ne depasse' % w, x == [], x)
            b.shot('themes-tel-%d-%s' % (w, lang))
            pg.clic('[data-th="ranger"]', 0.5)
            x = deborde(b, 'dialog[open]')
            y = b.ev("(()=>{const d=document.querySelector('dialog[open]'),q=d.querySelector('.primary');d.scrollTop=1e5;"
                     "const a=q.getBoundingClientRect();return a.bottom<=innerHeight&&a.top>=0;})()")
            r.check('%d : la fenetre Ranger tient, son bouton s\'atteint' % w, x == [] and y, [x, y])
            b.ev("document.querySelector('dialog[open]').scrollTop=0;true")
            b.shot('themes-tel-ranger-%d-%s' % (w, lang))
            if lang == 'en':
                r.check('%d : anglais' % w, 'No topic' in pg.t('dialog[open]') and 'Thème' not in pg.t('dialog[open] h3'))

b = type('Fin', (), {'errors': errs})()
sys.exit(1 if r.end(b) else 0)
