# @parties-5
# Le planning de la 1.14.0 : une plage de concentration propose quoi faire, un
# Pomodoro lance dessus lui donne son nom et compte le temps, la page Focus
# montre le prochain creneau, la semaine est une vraie grille horaire, et une
# semaine trop chargee s'allege. Rien n'est enregistre sans un geste.
# La page croit etre le lundi 4 janvier 2027 a 16:20.
import json
import sys
from cdp import Report
from outils import J, partie, text
from outils_appli import Appli, errs, met, nb
from outils_cartes import C
from outils_semaine import (BLOCS, FOCUS, LOURD, LUNDI, VEILLE, controle, focus_faits, mn, semaine, tache)

r = Report()
P = '#plan-view '
A1620 = (2027, 1, 4, 16, 20)


def planning(plan=None, stats=None, **k):
    e = met(discipline_plan=plan or semaine())
    if stats:
        e += met(pomo_stats=stats)
    k.setdefault('depart', A1620)
    k.setdefault('vue', 'plan')
    return Appli(extra=e, **k)


def lignes_jour(a):
    """{ titre : sous-titre } des creneaux affiches (la suite de la journee)."""
    return dict(a.b.ev(
        "Array.from(document.querySelectorAll('#plan-view .pl-flow .pl-ev')).map(e=>["
        "(e.querySelector('.pl-ev-title')||{innerText:''}).innerText,"
        "(e.querySelector('.pl-ev-sub')||{innerText:''}).innerText.replace(/[\\u00a0\\u202f]/g,' ')])"))


def maintenant(a):
    return nb(text(a.b, P + '.pl-now-main b'))


def jour(a, k):
    """Va au jour k (AAAA-MM-JJ) : une semaine plus loin si besoin."""
    for _ in range(3):
        if a.b.ev("!!document.querySelector('#plan-view [data-act=pick][data-k=\"%s\"]')" % k):
            break
        a.clic(P + '[data-act="%s"]' % ('weekPrev' if a.b.ev(
            "document.querySelector('#plan-view [data-act=pick]').dataset.k>%s" % J(k)) else 'weekNext'))
    if a.b.ev("!document.querySelector('#plan-view [data-act=pick][data-k=\"%s\"].on')" % k):
        a.clic(P + '[data-act="pick"][data-k="%s"]' % k, 0.45)


def prods(a, k=None):
    """Les creneaux de travail (type prod) du jour affiche."""
    return a.b.ev("Array.from(document.querySelectorAll('#plan-view .pl-flow .pl-ev.t-prod "
                  ".pl-ev-title')).map(e=>e.innerText)")


def ajouts(a, k=LUNDI):
    return ((a.lit('discipline-plan') or {}).get('overrides') or {}).get(k) or {'add': [], 'skip': []}


# ==========================================================================
if partie(1):
    print('[Une plage vide propose quoi faire]')
    plan = semaine(agenda={LUNDI: [tache()]}, exams=[controle('2027-01-06')])
    with planning(plan, focus_faits(j0102={'Révision Français : Le roman': 50}, **VEILLE)) as a:
        r.check('d\'abord la tache du jour', maintenant(a) == 'DM de maths' and
                'à faire aujourd\'hui' in a.t(P + '.pl-now-main'), a.t(P + '.pl-now-main'))
        r.check('le nombre de pomodoros est ecrit', '3 pomodoros' in a.t(P + '.pl-now-main'),
                a.t(P + '.pl-now-main'))
        L = lignes_jour(a)
        r.check('puis le contrôle qui approche', L.get('Révision Philosophie', '').startswith(
            'contrôle dans 2 jours'), L)
        r.check('« Ensuite » donne le vrai travail', 'Révision Philosophie à 17:55' in
                a.t(P + '.pl-now-next'), a.t(P + '.pl-now-next'))
        a.b.shot('v1140-5-plage')
        jour(a, '2027-01-05')
        r.check('la veille du contrôle : « le lendemain »', lignes_jour(a).get(
            'Révision Philosophie', '').startswith('contrôle le lendemain'), lignes_jour(a))
        jour(a, '2027-01-06')
        r.check('le jour meme : une matiere du prochain jour de cours', prods(a) == ['NSI'] and
                lignes_jour(a)['NSI'].startswith('cours jeudi à 10:10'), lignes_jour(a))
        # vendredi 1, samedi 2, dimanche 1 : les trois matieres du lundi, sans
        # repeter la meme d'un jour a l'autre ; Francais, deja travaille, en dernier
        suite = []
        for k in ('2027-01-08', '2027-01-09', '2027-01-10'):
            jour(a, k)
            suite.append(prods(a))
        r.check('avant le lundi suivant : ses matieres a tour de role, la moins travaillee d\'abord',
                suite == [['Maths'], ['NSI', 'Français'], ['Maths']], suite)
        jour(a, '2027-01-12')
        r.check('au-dela d\'une semaine, la date est precisee', 'cours mercredi 13 janvier à' in
                ' '.join(lignes_jour(a).values()), lignes_jour(a))
        apres = a.lit('discipline-plan')
        r.check('rien n\'est enregistre : regarder ne change pas le planning', apres['updated'] == 1 and
                not apres['overrides'] and apres['agenda'][LUNDI][0]['start'] is None, apres['overrides'])

    print('[Les choix d\'une plage]')
    with planning(plan) as a:
        a.clic(P + '.pl-now-main', 0.5)
        ch = a.tous('.pl-pick b')
        r.check('la fenetre propose les autres sujets', ch[:4] == [
            'DM de maths', 'Révision Philosophie', 'Physique-Chimie', 'Anglais'], ch)
        r.check('ni EPS, ni vie de classe', not [x for x in ch if x in ('EPS', 'Vie de classe')], ch)
        r.check('celui de la plage est marque', a.tous('.pl-pick.on b') == ['DM de maths'],
                a.tous('.pl-pick.on b'))
        r.check('le reste est range : ni « Enregistrer », ni « Retirer »', a.b.ev(
            "['.primary','[data-x=\"del\"]','input[name=title]'].every(s=>!document.querySelector("
            "'dialog[open] '+s).checkVisibility())"))
        a.b.shot('v1140-6-choix')
        a.b.ev("document.querySelector('.pl-other').open=true;true")
        a.b.wait(0.3)
        r.check('... et revient quand on l\'ouvre', a.b.ev(
            "['.primary','[data-x=\"del\"]','input[name=title]'].every(s=>document.querySelector("
            "'dialog[open] '+s).checkVisibility())&&!document.querySelector('dialog[open] "
            "[data-x=\"skip\"]').checkVisibility()"))

    print('[Les cartes du jour]')
    with planning(semaine(timetable={'source': 'manual', 'updated': 1, 'classes': [
            {'id': 'x', 'day': 0, 'start': 480, 'end': 540, 'subject': 'EPS', 'room': '', 'color': ''}]}),
            vue='cartes') as a:
        a.b.until("!!document.querySelector('#cartes-view .fc')", 8)
        a.b.ev("(async()=>{const D=%s,e=await D.lire();const p=await D.paquet(e,{name:'Verbes'});"
               "await D.ajouter(e,p.id,%s);})()" % (C, J([{'q': 'q%d' % i, 'a': 'a%d' % i} for i in range(8)])))
        for v in ('home', 'cartes', 'plan'):
            a.va(v)
        a.b.until("!!document.querySelector('#plan-view .pl-fcs')", 5)
        r.check('« À faire » les annonce', a.t(P + '.pl-fcs').startswith('8 cartes à réviser'),
                a.t(P + '.pl-fcs'))
        r.check('sans rien d\'autre a faire, la plage les propose', maintenant(a) == 'Cartes de révision',
                maintenant(a))
        r.check('... avec un bouton « Réviser »', a.t(P + '.pl-now-acts .pl-focus') == 'Réviser',
                a.t(P + '.pl-now-acts'))
        a.clic(P + '.pl-now-acts .pl-focus', 0.6)
        r.check('... qui ouvre la revision', a.b.until(
            "!!document.querySelector('#cartes-view .fc-play, #cartes-view .fc-card, .fc-face')", 5),
            a.t('#cartes-view')[:200])

    print('[En anglais]')
    with planning(plan, lang='en') as a:
        r.check('« to do today »', maintenant(a) == 'DM de maths' and 'to do today' in
                a.t(P + '.pl-now-main'), a.t(P + '.pl-now-main'))
        r.check('« test in 2 days »', lignes_jour(a).get('Philosophie revision', '').startswith(
            'test in 2 days'), lignes_jour(a))
        a.clic(P + '.pl-now-main', 0.5)
        r.check('« class tomorrow at 09:00 »', 'class tomorrow at 09:00' in a.tous('.pl-pick small'),
                a.tous('.pl-pick small'))

def seul(a, k=LUNDI):
    """Les creneaux de travail du jour : (titre, debut, fin, id de la plage)."""
    return sorted((x['title'], x['start'], x['end'], x.get('from')) for x in ajouts(a, k)['add'])


# ce qu'il reste sous « Demarrer » (au-dessus de la barre du telephone), et
# la largeur de l'heure dans le cadran
PLACE = """(function(){
  scrollTo(0,0);
  var t=document.querySelector('#tabbar').getBoundingClientRect(),g=document.createRange();
  g.selectNodeContents(document.querySelector('#pt'));
  return {sous:Math.round((t.height?t.top:innerHeight)-
      document.querySelector('#p-toggle').getBoundingClientRect().bottom),
    cadran:Math.round(document.querySelector('.pomo-dial').getBoundingClientRect().width),
    heure:Math.round(g.getBoundingClientRect().width),
    large:document.documentElement.scrollWidth<=innerWidth};
})()"""


def places(a, tailles, tel=False):
    out = {}
    for w, h in tailles:
        if tel:
            a.b.mobile(w, h)
        else:
            a.b.call('Emulation.setDeviceMetricsOverride', {
                'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': False})
        a.b.wait(0.2)
        out['%dx%d' % (w, h)] = a.b.ev(PLACE)
    return out


def finit(a):
    """Le minuteur en cours va au bout, puis la pause est passee."""
    a.passe(a.etat['dur'] + 1)
    a.b.until("JSON.parse(localStorage.getItem('justdo-pomo-state')).mode!=='focus'", 20)
    a.b.wait(0.3)


# ==========================================================================
if partie(2):
    print('[Choisir ce qu\'on fait]')
    with planning(semaine(exams=[controle('2027-01-06')])) as a:
        soir = P + '.pl-flow .pl-ev.is-idea .pl-ev-main'
        r.check('plage du soir : une matiere de demain', a.t(P + '.pl-flow .pl-ev.is-idea .pl-ev-title') ==
                'Physique-Chimie', lignes_jour(a))
        a.clic(soir, 0.5)
        a.b.ev("Array.from(document.querySelectorAll('.pl-pick')).find(x=>x.innerText.startsWith('Anglais')).click();true")
        a.b.wait(0.5)
        r.check('un toucher : la plage devient « Anglais », ce jour-la', seul(a) == [
            ('Anglais', mn('17:55'), mn('19:25'), 'p01')] and ajouts(a)['skip'] == ['p01'] and
            'Anglais' in prods(a), [seul(a), ajouts(a)['skip'], prods(a)])
        r.check('la semaine type ne bouge pas', a.lit('discipline-plan')['routine'] == semaine()['routine'])
        jour(a, '2027-01-11')
        r.check('... et lundi prochain, la plage est de nouveau libre', a.b.ev(
            "document.querySelectorAll('#plan-view .pl-flow .pl-ev.is-idea').length") == 2, prods(a))
        jour(a, LUNDI)
        a.clic(P + '.pl-flow .pl-ev.t-prod:not(.is-idea) .pl-ev-main', 0.5)
        a.b.ev("Array.from(document.querySelectorAll('.pl-pick')).find(x=>x.innerText.startsWith('Maths')).click();true")
        a.b.wait(0.5)
        r.check('changer d\'avis : toujours un seul creneau', [x[0] for x in seul(a)] == ['Maths'], seul(a))
        a.clic(P + '.pl-flow .pl-ev.t-prod:not(.is-idea) .pl-ev-main', 0.5)
        a.clic('dialog[open] [data-x="skip"]', 0.5)
        r.check('« Pas ce jour-là » l\'enleve de ce lundi', prods(a) == [] and
                a.lit('discipline-plan')['routine'] == semaine()['routine'], prods(a))
        a.clic('.jd-toast button', 0.5)
        r.check('... et « Annuler » le remet', prods(a) == ['Maths'], prods(a))

    print('[« C\'est fait » garde le nom du travail]')
    with planning(semaine(agenda={LUNDI: [tache()]})) as a:
        a.clic(P + '.pl-now-ok', 0.6)
        p = a.lit('discipline-plan')
        r.check('la plage proposait une tache : c\'est elle qui est cochee', p['agenda'][LUNDI][0]['done'] and
                p['agenda'][LUNDI][0]['start'] == mn('16:00') and not p['done'], [p['agenda'], p['done']])
        a.clic(P + '.pl-flow .pl-ev.t-prod .pl-chk', 0.6)
        p = a.lit('discipline-plan')
        nom = seul(a)[0][0] if seul(a) else ''
        r.check('une matiere : le creneau coche porte son nom', nom == 'Physique-Chimie' and
                list(p['done'][LUNDI]) == [ajouts(a)['add'][0]['id']], [seul(a), p['done']])
        r.check('... et la journee est complete', a.t(P + '.dj-jour h4') == 'Journée réussie', a.t(P + '.dj-hero'))

    print('[Une plage pour un contrôle : une vraie seance]')
    with planning(semaine(exams=[controle('2027-01-06')])) as a:
        a.clic(P + '.pl-now-acts .pl-focus', 0.8)
        p = a.lit('discipline-plan')
        s = p['agenda'].get(LUNDI) or [{}]
        r.check('la seance est creee a cette heure', [(x['id'], x['title'], x['start'], x['end']) for x in s] == [
            ('rv_a1_2', 'Révision Philosophie', mn('16:00'), mn('17:30'))] and p['exams'][0]['offs'] == [2], s)
        a.va('plan')
        r.check('... elle compte pour le contrôle', 'J-2 Philosophie 0/1' in a.t(P + '.pl-exc'), a.t(P + '.pl-exc'))
        jour(a, '2027-01-05')
        r.check('demain aussi, la plage propose de reviser', prods(a) == ['Révision Philosophie'], prods(a))
        for i in range(3):
            a.va('pomo')
            if a.etat['mode'] != 'focus':
                a.clic('#p-skip')
            if not a.etat['run']:
                a.clic('#p-toggle')
            finit(a)
        s = a.lit('discipline-plan')['agenda'][LUNDI][0]
        r.check('3 pomodoros plus tard, la seance est cochee', s['done'] is True, s)
    prevu = semaine(exams=[controle('2027-01-08', offs=[2])], agenda={'2027-01-06': [
        tache('rv_a1_2', 'Révision Philosophie', start=mn('16:00'), end=mn('16:45'))]})
    with planning(prevu) as a:
        r.check('des seances sont deja prevues : la plage reste pour les cours de demain',
                maintenant(a) == 'Physique-Chimie', maintenant(a))
        a.clic(P + '.pl-now-main', 0.5)
        r.check('... mais on peut toujours choisir de reviser', a.tous('.pl-pick b')[-1] == 'Révision Philosophie',
                a.tous('.pl-pick b'))
        a.clic('.pl-pick:last-child', 0.5)
        p = a.lit('discipline-plan')
        r.check('... une seance de plus', [x['id'] for x in p['agenda'][LUNDI]] == ['rv_a1_4'] and
                p['exams'][0]['offs'] == [4, 2], p['agenda'])

    print('[Un Pomodoro depuis la plage]')
    with planning(semaine()) as a:
        pts = a.b.ev("window.rangsStats().points")
        a.clic(P + '.pl-now-acts .pl-focus', 0.8)
        r.check('le minuteur part sur ce sujet', a.etat['run'] and a.etat['mode'] == 'focus' and
                a.b.ev("window.JustDoPomo.get().subj") == 'Physique-Chimie', a.etat)
        r.check('... avec les 3 pomodoros que la plage contient', a.b.ev(
            "JSON.parse(localStorage.getItem('justdo-pomo-tasks')).map(t=>t.est)") == [3], a.lit('pomo-tasks'))
        r.check('la plage prend son nom', ('Physique-Chimie', mn('16:00'), mn('17:30'), 'p00') in seul(a), seul(a))
        r.check('... et celle du soir aussi : ce sont les deux importantes du jour', ('Anglais', mn('17:55'), mn('19:25'),
                'p01') in seul(a) and a.lit('jours')['d'][LUNDI]['n'] == 2, [seul(a), a.lit('jours')])
        finit(a)
        a.va('plan')
        r.check('le temps fait s\'affiche', '25 min de focus' in a.t(P + '.pl-now-main') and a.b.ev(
            "document.querySelectorAll('#plan-view .pl-now .pl-pom i.on').length") == 1, a.t(P + '.pl-now-main'))
        r.check('... et le total du jour en haut', '25 min de focus' in a.t(P + '.pl-day-head'),
                a.t(P + '.pl-day-head'))
        r.check('un focus sur deux : rien n\'est coche', not a.lit('discipline-plan')['done'])
        for i in range(2):
            a.va('pomo')
            if a.etat['mode'] != 'focus':
                a.clic('#p-skip')
            a.clic('#p-toggle')
            finit(a)
        a.va('plan')
        p = a.lit('discipline-plan')
        r.check('les 3 sont faits : le creneau se coche tout seul', list(p['done'].get(LUNDI, {})) == [
            ajouts(a)['add'][0]['id']], p['done'])
        r.check('... et c\'est dit', 'Physique-Chimie : fait comme prévu' in nb(a.message('fait comme prévu', 6)),
                a.t('.jd-toast'))
        a.b.shot('v1140-7-temps-fait')
        r.check('aucun point de plus que ceux du Pomodoro', a.b.ev(
            "(function(){var s=window.rangsStats().points;var p=JSON.parse(localStorage.getItem("
            "'justdo-discipline-plan'));var d=p.done;p.done={};localStorage.setItem('justdo-discipline-plan',"
            "JSON.stringify(p));var t=window.rangsStats().points;p.done=d;localStorage.setItem("
            "'justdo-discipline-plan',JSON.stringify(p));return s===t;})()"), pts)

    print('[Un Pomodoro lance d\'ailleurs]')
    with planning(semaine(agenda={LUNDI: [tache(), tache('tk2', 'Lire le chapitre 3')]})) as a:
        a.b.ev("[...document.querySelectorAll('#plan-view .dj-imp li')].find(x=>x.innerText.includes('chapitre 3'))"
               ".querySelector('.pl-focus').click();true")
        a.b.wait(0.8)
        ag = {x['id']: x['start'] for x in a.lit('discipline-plan')['agenda'][LUNDI]}
        r.check('la tache lancee prend la plage en cours', ag == {'tk1': None, 'tk2': mn('16:00')}, ag)
        a.va('plan')
        r.check('l\'autre passe a la plage suivante', maintenant(a) == 'Lire le chapitre 3' and
                'DM de maths' in prods(a), [maintenant(a), prods(a)])
    with planning(semaine(), vue='pomo') as a:
        a.clic('#p-toggle')
        r.check('un minuteur sans nom ne change rien', not ajouts(a)['add'] and
                a.lit('discipline-plan')['updated'] == 1, ajouts(a))
        a.clic('#p-toggle')
    mien = semaine()
    mien['routine'][0] = [dict(x, title='Mon projet', user=True) if x['id'] == 'p00' else x
                          for x in mien['routine'][0]]
    with planning(mien) as a:
        r.check('une plage a laquelle tu as donne un nom le garde', maintenant(a) == 'Mon projet', maintenant(a))
        a.b.ev("window.pomoFocus({title:'Anglais'});true")
        a.b.wait(0.6)
        r.check('... meme si un autre focus est lance dessus', not ajouts(a)['add'] and
                not ajouts(a)['skip'], ajouts(a))


# ==========================================================================
if partie(3):
    print('[Focus montre ce qui est prevu]')
    plan = semaine(agenda={LUNDI: [tache()]}, exams=[controle('2027-01-06')])
    with planning(plan, vue='pomo') as a:
        r.check('le creneau en cours, et ce qui suit', a.t('.nx') == 'Maintenant · jusqu\'à 17:30 DM de maths '
                'à faire aujourd\'hui 3 pomodoros Lancer Ensuite : Révision Philosophie à 17:55', a.t('.nx'))
        a.b.shot('v1140-8-focus')
        a.clic('.nx-go', 0.7)
        r.check('« Lancer » demarre le bon focus', a.etat['run'] and a.b.ev(
            "window.JustDoPomo.get().title") == 'DM de maths', a.etat)
        r.check('... et le bandeau le dit', a.t('.nx-on') == 'En cours' and not a.t('.nx-go'), a.t('.nx'))
        a.passe(300)
        a.clic('#p-toggle')
        r.check('en pause : pas de deuxieme « Lancer »', not a.t('.nx-go'), a.t('.nx'))
        a.clic('.nx-main', 0.6)
        r.check('toucher le bandeau ouvre le planning', a.b.ev(
            "!document.getElementById('plan-view').classList.contains('hidden')"))
    with planning(plan, vue='pomo', depart=(2027, 1, 4, 15, 0)) as a:
        r.check('pendant un cours : le prochain creneau', a.t('.nx').startswith(
            'Prochain créneau · 16:00 – 17:30 DM de maths') and a.t('.nx-go') == 'Commencer', a.t('.nx'))
        a.clic('.nx-go', 0.7)
        ag = a.lit('discipline-plan')['agenda'][LUNDI][0]
        r.check('commence plus tot : la plage prevue est bien prise', ag['start'] == mn('16:00'), ag)
    with planning(semaine(), vue='pomo', depart=(2027, 1, 4, 21, 0)) as a:
        r.check('rien de prevu : pas de bandeau', not a.t('.nx'), a.t('.nx'))
    with planning(semaine(mode='list'), vue='pomo') as a:
        r.check('mode Liste : pas de bandeau', not a.t('.nx'), a.t('.nx'))
    with planning(plan, vue='pomo', tel=True, lang='en') as a:
        r.check('telephone, en anglais', a.t('.nx').startswith('Now · until 17:30 DM de maths to do today') and
                a.t('.nx-go') == 'Start' and a.b.ev(
                    "document.documentElement.scrollWidth<=innerWidth"), a.t('.nx'))

    print('[Demarrer et Pause restent visibles sans defiler]')
    PC = ((1904, 940), (1520, 781), (1520, 780), (1520, 703), (1350, 673), (1264, 600))
    TEL = ((412, 915), (390, 844), (360, 820), (390, 761), (360, 701), (375, 667), (390, 664),
           (360, 640))
    for nom, tel, tailles in (('PC', False, PC), ('telephone', True, TEL)):
        with planning(plan, vue='pomo', tel=tel) as a:
            for quoi, clics in (('a l\'arret', ()), ('en marche', ('#p-toggle',)),
                                ('en pause', ('#p-toggle', '[data-m="short"]', '#p-toggle'))):
                for c in clics:
                    a.clic(c, 0.4)
                    a.b.ev("(function(){var d=document.querySelector('dialog[open]');"
                           "if(d)d.close();})();true")
                p = places(a, tailles, tel)
                r.check('%s, %s : le bouton se voit en entier' % (nom, quoi),
                        all(x['sous'] >= 5 for x in p.values()), p)
                r.check('... et l\'heure tient dans le cadran',
                        all(x['heure'] <= x['cadran'] * 0.8 and x['large'] for x in p.values()), p)
            p = places(a, tailles[:1], tel)
            r.check('grand ecran : le cadran garde sa taille', list(p.values())[0]['cadran'] ==
                    (206 if tel else 236), p)
    long = semaine(exams=[controle('2027-01-06', 'Enseignement scientifique et mathématiques')])
    for tel, tailles in ((False, PC[3:]), (True, TEL[3:])):
        with planning(long, vue='pomo', tel=tel) as a:
            p = places(a, tailles, tel)
            r.check('un nom tres long ne pousse pas le bouton dehors', 'Enseignement scientifique' in a.t('.nx') and
                    all(x['sous'] >= 5 and x['large'] for x in p.values()), p)

    print('[Accueil et rappels]')
    with planning(plan, vue='home') as a:
        r.check('l\'accueil propose le meme travail', a.t('.hm-now-t') == 'DM de maths' and
                'à faire aujourd\'hui' in a.t('.hm-now-sub'), a.t('.hm-now'))
        r.check('... et la suite', 'Révision Philosophie à 17:55' in a.t('.hm-now-after'), a.t('.hm-now-after'))
        a.clic('.hm-now-go', 0.7)
        r.check('« Lancer le focus » prend la plage', a.etat['run'] and
                a.lit('discipline-plan')['agenda'][LUNDI][0]['start'] == mn('16:00'), a.etat)
    with planning(plan, vue='pomo') as a:
        a.clic('#pomo-view [data-pr="b"]')
        a.va('home')
        a.clic('.hm-now-go', 0.7)
        r.check('en 50/10, l\'accueil compte comme le planning : 1 pomodoro pour 1 h 30', a.b.ev(
            "JSON.parse(localStorage.getItem('justdo-pomo-tasks')).map(t=>t.est)") == [1], a.lit('pomo-tasks'))


# ==========================================================================
if partie(4):
    BOITE = ("(function(s,i){var e=document.querySelectorAll(s)[i||0];if(!e)return null;var c=e.getBoundingClientRect();"
             "return [c.left,c.top,c.width,c.height].map(Math.round);})")

    def boite(a, sel, i=0):
        return a.b.ev('%s(%s,%d)' % (BOITE, J(sel), i))

    def bloc(a, col, nom):
        """Position d'un bloc de la colonne col (0 = lundi), par son nom."""
        return a.b.ev("(function(){var e=Array.from(document.querySelectorAll('#plan-view .pl-wcol')[%d]"
                      ".querySelectorAll('.pl-wev')).find(x=>x.querySelector('b').innerText===%s);if(!e)return null;"
                      "var c=e.getBoundingClientRect();return {x:c.left,y:c.top,w:c.width,h:c.height,cls:e.className};"
                      "})()" % (col, J(nom)))

    print('[La semaine, comme un emploi du temps]')
    plan = semaine(agenda={LUNDI: [tache()], '2027-01-05': [tache('tk3', 'Rendez-vous', start=mn('13:00'),
                   end=mn('13:30'), cat='task')]}, exams=[controle('2027-01-06')], view='week')
    with planning(plan, w=1366) as a:
        r.check('7 colonnes et l\'axe des heures', a.b.ev(
            "[document.querySelectorAll('#plan-view .pl-wcol').length,document.querySelectorAll("
            "'#plan-view .pl-waxis span').length>=12]") == [7, True])
        m, f, n = bloc(a, 0, 'Maths'), bloc(a, 0, 'Français'), bloc(a, 0, 'NSI')
        r.check('la hauteur suit la duree : 1 h 55 = 1 h 55', m and abs(m['h'] - f['h']) < 1 and
                abs(m['h'] - 50 * 115 / 60) < 3, [m, f])
        r.check('... et la place suit l\'heure', abs((n['y'] - m['y']) - 50 * (mn('13:35') - mn('08:00')) / 60) < 2,
                [m, n])
        mer = bloc(a, 2, 'Maths')
        r.check('la meme heure est a la meme hauteur dans toutes les colonnes', abs(mer['y'] - m['y']) < 1,
                [mer, m])
        r.check('les cours sont pleins, les plages vides en pointilles', a.b.ev(
            "(function(){var g=e=>getComputedStyle(e);return [g(document.querySelector('.pl-wev.t-school'))"
            ".borderStyle.indexOf('dashed')<0, g(document.querySelector('.pl-wcol:nth-child(3) .pl-wev.is-empty'))"
            ".borderTopStyle==='dashed'];})()") == [True, True])
        r.check('une plage porte son idee', bool(bloc(a, 1, 'Révision Philosophie')) and
                'is-empty' in bloc(a, 1, 'Révision Philosophie')['cls'])
        r.check('l\'heure qu\'il est : un trait et 16:20 a gauche', a.t('.pl-wnow-h') == '16:20' and
                boite(a, '.pl-wnow')[0] == boite(a, '.pl-wcol.is-today')[0] + (0 if a.b.ev(
                    "getComputedStyle(document.querySelector('.pl-wcol.is-today')).borderLeftWidth") == '0px' else 1),
                [a.t('.pl-wnow-h'), boite(a, '.pl-wnow')])
        r.check('le contrôle en haut de son jour', a.t('.pl-wcol:nth-child(4) .pl-wexam') == 'Contrôle de Philosophie',
                a.t('.pl-wcol:nth-child(4)')[:80])
        r.check('rien ne depasse de la page', a.b.ev("document.documentElement.scrollWidth<=innerWidth"))
        a.b.shot('v1140-9-semaine')
        # l'heure avance : le trait descend, sans tout redessiner
        y = boite(a, '.pl-wnow')[1]
        a.b.ev("document.querySelector('.pl-week').__moi=1;true")
        a.passe(30 * 60)
        a.b.ev("document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('focus'));true")
        a.b.until("document.querySelector('.pl-wnow-h').textContent==='16:50'", 33)
        r.check('une demi-heure plus tard, le trait a avance', a.t('.pl-wnow-h') == '16:50' and
                abs(boite(a, '.pl-wnow')[1] - y - 25) <= 1, [y, boite(a, '.pl-wnow')])

        print('[Toucher la semaine]')
        a.b.ev("document.querySelectorAll('.pl-wcol')[1].querySelector('.pl-wev.t-school').click();true")
        a.b.wait(0.5)
        r.check('un cours s\'ouvre', a.b.ev("document.querySelector('dialog[open] input[name=title]').value") ==
                'Physique-Chimie')
        a.b.ev("document.querySelector('dialog[open]').close();true")
        a.b.wait(0.3)
        libre = a.b.ev("(function(){var e=Array.from(document.querySelectorAll('.pl-wcol')[2].querySelectorAll("
                       "'.pl-wfree')).find(x=>x.dataset.s==='%d');if(!e)return '';e.click();return e.innerText;})()"
                       % mn('17:00'))
        a.b.wait(0.5)
        r.check('un moment libre : ajouter a cette heure, ce jour-la', libre == '+ 17:00' and a.b.ev(
            "(function(){var d=document.querySelector('dialog[open]');return d&&Array.from(d.querySelectorAll("
            "'input[type=time]')).map(x=>x.value)[0];})()") == '17:00', libre)
        a.b.ev("document.querySelector('dialog[open]').close();true")
        a.b.wait(0.3)
        a.clic('.pl-wcol:nth-child(4) .pl-wcol-head', 0.6)
        r.check('le nom du jour ouvre la journee', a.t(P + '.pl-day-head h3').startswith('Mercredi 6 janvier') or
                'ercredi 6 janvier' in a.t(P + '.pl-day-head'), a.t(P + '.pl-day-head'))

    print('[Deux choses a la meme heure, vacances, semaines A et B]')
    croise = semaine(view='week', agenda={'2027-01-05': [tache('tk4', 'Dentiste', start=mn('09:30'), end=mn('10:30'),
                                                               cat='task')]})
    croise['timetable']['classes'][0]['week'] = 'A'
    croise['timetable']['classes'].append(dict(croise['timetable']['classes'][0], id='cB', subject='Latin', week='B'))
    croise['config']['holiCustom'] = [{'id': 'h1', 's': '2027-01-08', 'e': '2027-01-10', 'title': 'Pont'}]
    with planning(croise, w=1366) as a:
        d, p = bloc(a, 1, 'Dentiste'), bloc(a, 1, 'Physique-Chimie')
        r.check('cote a cote, sans se cacher', d and p and (d['x'] + d['w'] <= p['x'] + 1 or
                p['x'] + p['w'] <= d['x'] + 1), [d, p])
        noms = [bool(bloc(a, 0, 'Maths')), bool(bloc(a, 0, 'Latin'))]
        a.clic(P + '[data-act="next"]', 0.6)
        apres = [bool(bloc(a, 0, 'Maths')), bool(bloc(a, 0, 'Latin'))]
        r.check('une semaine sur deux', sorted(noms) == [False, True] and apres == noms[::-1], [noms, apres])
        a.clic(P + '[data-act="prev"]', 0.6)
        r.check('vacances : pas de cours, et c\'est ecrit', a.b.ev(
            "Array.from(document.querySelectorAll('.pl-wcol.is-holi')).map(c=>c.querySelectorAll('.t-school').length)"
            ) == [0, 0, 0] and 'Vac.' in a.t('.pl-wcol.is-holi .pl-wcol-head'), a.t('.pl-wcol.is-holi'))

    print('[Sur telephone]')
    with planning(dict(plan, view='week'), tel=True) as a:
        x = a.b.ev("(function(){var w=document.querySelector('.pl-week'),c=document.querySelector('.pl-wcol.is-today')"
                   ".getBoundingClientRect(),n=document.querySelector('.pl-waxis').getBoundingClientRect();return "
                   "{page:document.documentElement.scrollWidth<=innerWidth,defile:w.scrollWidth>w.clientWidth+200,"
                   "auj:c.left>=n.right-2&&c.right<=innerWidth,larg:Math.round(c.width),axe:n.left>=-1};})()")
        r.check('la semaine defile dans son cadre, aujourd\'hui visible', x['page'] and x['defile'] and
                x['auj'] and x['axe'], x)
        r.check('des colonnes assez larges pour lire', x['larg'] >= 100, x)
        a.b.ev("document.querySelector('.pl-week').scrollLeft=9999;true")
        a.b.wait(0.4)
        r.check('au bout : dimanche, et les heures toujours a gauche', a.b.ev(
            "(function(){var L=document.querySelectorAll('.pl-wcol'),c=L[6].getBoundingClientRect(),n=document"
            ".querySelector('.pl-waxis').getBoundingClientRect();return c.right<=innerWidth+1&&Math.abs(n.left)<=1;})()"))
        a.b.shot('v1140-10-semaine-tel')
        petit = a.b.ev("Array.from(document.querySelectorAll('.pl-wadd,.pl-wcol-head')).filter(e=>{var c=e."
                       "getBoundingClientRect();return c.height<28||c.width<28;}).length")
        r.check('des boutons assez grands pour le doigt', petit == 0, petit)


# ==========================================================================
if partie(5):
    def plages(a):
        return [[(x['start'], x['end']) for x in j if x['type'] == 'prod']
                for j in a.lit('discipline-plan')['routine']]

    def semaine_type(p):
        return [sorted((x['id'], x['type'], x['title'], x['start'], x['end']) for x in j) for j in p['routine']]

    print('[Alleger une semaine d\'avant]')
    lourd = semaine(LOURD, {'focusMax': 3}, done={LUNDI: {'p00': True}})
    lourd['routine'][2].append({'id': 'moi', 'type': 'prod', 'title': 'Piano', 'start': mn('17:45'),
                                'end': mn('18:30'), 'items': []})
    with planning(lourd) as a:
        r.check('la proposition s\'affiche', '18 plages' in a.t('.pl-light') and
                a.t('.pl-light .pl-btn') == 'Alléger ma semaine', a.t('.pl-light'))
        a.b.shot('v1140-11-alleger')
        a.clic(P + '[data-act="light"]', 0.6)
        L = plages(a)
        r.check('une ou deux plages par jour', sum(map(len, L)) <= 13 and all(1 <= len(x) <= 3 for x in L), L)
        r.check('jamais avant le premier cours', all(not x or min(s for s, _ in x) >= c for x, c in zip(
            L, [480, 540, 480, 480, 610, 0, 0])), L)
        r.check('tes creneaux a toi ne bougent pas', (mn('17:45'), mn('18:30')) in L[2], L[2])
        r.check('la proposition ne revient pas', not a.t('.pl-light') and
                a.lit('discipline-plan')['config']['light'] == 1)
        r.check('« Annuler » remet tout', 'au lieu de 18' in a.t('.jd-toast'), a.t('.jd-toast'))
        a.clic('.jd-toast button', 0.6)
        p = a.lit('discipline-plan')
        r.check('... exactement comme avant', semaine_type(p) == semaine_type(lourd) and
                p['done'] == lourd['done'] and p['config']['focusMax'] == 3 and not a.t('.pl-light'),
                [p['done'], p['config']])
    with planning(lourd) as a:
        a.clic(P + '[data-act="lightNo"]', 0.5)
        r.check('« Garder comme ça » : rien ne change, et on n\'en parle plus', not a.t('.pl-light') and
                semaine_type(a.lit('discipline-plan')) == semaine_type(lourd), a.t('.pl-light'))
        a.recharge()
        a.va('plan')
        r.check('... meme apres avoir rouvert', not a.t('.pl-light'))
    with planning(semaine()) as a:
        r.check('une semaine raisonnable : pas de proposition', not a.t('.pl-light'), a.t('.pl-light'))


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
