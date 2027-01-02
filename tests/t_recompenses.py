# @parties-5
# Recompenses (1.18.0) : la fete de la journee reussie (une fois par jour, trois
# secondes, jamais en plus de celle de la serie), le calendrier des journees
# reussies dans Progres, et « On repart doucement » : le lendemain d'un jour sans
# rien, dix minutes suffisent, et le plan normal est a un toucher.
# La page croit etre le lundi 4 janvier 2027.
import sys
from cdp import Report
from outils import J, has, partie
from outils_appli import Appli, errs, met, nb
from outils_semaine import LUNDI, controle, focus_faits, mn, semaine, tache

r = Report()
P = '#plan-view '
HIER = '2027-01-03'
SANS_FETE = "localStorage.removeItem('justdo-fete');localStorage.removeItem('justdo-jour-fete');"
ECOUTE = ("window.addEventListener('DOMContentLoaded',function(){window.__jour=[];window.__fetes=0;"
          "document.addEventListener('justdo:jour',function(e){__jour.push(e.detail.k)});"
          "new MutationObserver(function(L){L.forEach(function(m){m.addedNodes.forEach(function(n){"
          "if(n.id==='fete-ov')__fetes++})})}).observe(document.body,{childList:true})});")
W = {'n': 3, 'f': 3, 'w': 1, 'ok': 1, 'ts': 1}
PARTIE = {'n': 2, 'f': 1, 'w': 0, 'ok': 1, 'ts': 1}
RATEE = {'n': 2, 'f': 0, 'w': 0, 'ok': 1, 'ts': 1}


def appli(plan, h=16, m=20, jours=None, ecran=(1280, 900), **k):
    extra = met(discipline_plan=plan)
    if jours is not None:
        extra += met(jours={'v': 1, 'd': jours})
    k.setdefault('vue', 'plan')
    return Appli(extra=extra + k.pop('extra', ''), depart=(2027, 1, 4, h, m), avant=(ECOUTE,), w=ecran[0], h=ecran[1], **k)


def jour(a, k=LUNDI):
    j = ((a.lit('jours') or {}).get('d') or {}).get(k)
    return j and (j.get('ok', 0), j['n'], j['f'], j['w'])


def agenda(a, k=LUNDI):
    return {x['title']: x for x in a.lit('discipline-plan')['agenda'].get(k, [])}


def coche(a, id_, t=0.0):
    a.b.ev("document.querySelector('#plan-view .pl-chk[data-id=\"%s\"]').click();true" % id_)
    if t:
        a.b.wait(t)


def fete(a, s=3):
    return a.b.until("!!document.querySelector('#fete-ov.show')", s)


def finie(a, s=5):
    return a.b.until("!document.getElementById('fete-ov')", s)


def touche(a, key, code, vk, texte=None):
    k = {'key': key, 'code': code, 'windowsVirtualKeyCode': vk}
    a.b.call('Input.dispatchKeyEvent', dict(k, type='keyDown', **({'text': texte} if texte else {})))
    a.b.call('Input.dispatchKeyEvent', dict(k, type='keyUp'))


DEUX = semaine(agenda={LUNDI: [tache('a', 'DM de maths', top=True), tache('b', 'Anglais', top=True, done=True, doneOn=LUNDI),
                               tache('c', 'Lire 10 pages', cat='hobby')]})
UNE_SUR_DEUX = {LUNDI: {'n': 2, 'f': 1, 'w': 0, 'ok': 1, 'p': 1, 'i': {'a': 0, 'b': 1}, 'ts': 1}}

# ==========================================================================
if partie(1):
    print('[La fete]')
    with appli(DEUX, jours=dict(UNE_SUR_DEUX, **{'2027-01-02': W, '2026-12-30': W}), extra=SANS_FETE) as a:
        a.ecrit(fete=0)
        a.b.ev("localStorage.setItem('justdo-fete','%s');true" % LUNDI)
        t0 = a.b.ev('performance.now()')
        coche(a, 'a')
        r.check('la derniere importante : l\'ecran de fete s\'ouvre', fete(a) and has(a.b, '#fete-ov.rc-ov'))
        r.check('... tout de suite', a.b.ev('performance.now()') - t0 < 1500)
        a.b.wait(1.7)
        r.check('« Journée réussie », et un vrai chiffre', a.t('.rc-t') == 'Journée réussie' and
                a.t('.rc-m') == '2 journées réussies en janvier.', [a.t('.rc-t'), a.t('.rc-m')])
        r.check('un arc par importante, et la semaine en etoiles', a.b.ev(
            "[document.querySelectorAll('.rc-arc path').length,document.querySelectorAll('.rc-sem li').length,"
            "document.querySelectorAll('.rc-sem .auj').length,[...document.querySelectorAll('.rc-sem li')]"
            ".indexOf(document.querySelector('.rc-sem .auj'))]") == [2, 7, 1, 0])
        r.check('elle est annoncee aux lecteurs d\'ecran', 'Journée réussie' in
                a.b.ev("document.getElementById('fete-ov').getAttribute('aria-label')"))
        a.b.shot('v1180-1-fete')
        r.check('elle part toute seule en trois secondes', finie(a, 3) and a.b.ev('performance.now()') - t0 < 5200)
        r.check('elle est notee', a.b.ev("localStorage.getItem('justdo-jour-fete')") == LUNDI and jour(a) == (1, 2, 2, 1))
        coche(a, 'a', 0.5)
        coche(a, 'a', 1.6)
        r.check('decocher puis recocher : la journee est reussie, sans deuxieme fete', jour(a) == (1, 2, 2, 1) and
                a.b.ev('__fetes') == 1 and len(a.b.ev('__jour')) == 2, [a.b.ev('__fetes'), a.b.ev('__jour')])
        a.recharge()
        a.va('plan')
        a.b.wait(1.2)
        r.check('rouvrir la page : rien', a.b.ev('__fetes') == 0)

    print('[La fermer]')
    for nom, geste in (('un toucher', lambda a: a.b.ev("document.getElementById('fete-ov').click();true")),
                       ('Echap', lambda a: touche(a, 'Escape', 'Escape', 27))):
        with appli(DEUX, jours=UNE_SUR_DEUX) as a:
            a.b.ev("localStorage.removeItem('justdo-jour-fete');true")
            coche(a, 'a')
            fete(a)
            geste(a)
            r.check('%s la ferme aussitot' % nom, finie(a, 1.2))
    with appli(DEUX, jours=UNE_SUR_DEUX) as a:
        a.b.ev("localStorage.removeItem('justdo-jour-fete');true")
        a.b.ev("document.querySelector('#plan-view .pl-chk[data-id=\"a\"]').focus();true")
        touche(a, ' ', 'Space', 32, ' ')
        r.check('au clavier : Espace coche, et la fete s\'ouvre', fete(a) and agenda(a)['DM de maths']['done'])
        touche(a, ' ', 'Space', 32, ' ')
        r.check('... Espace la ferme, sans decocher la tache', finie(a, 1.2) and agenda(a)['DM de maths']['done'] and
                jour(a) == (1, 2, 2, 1), jour(a))

    print('[Le bon moment]')
    with appli(DEUX, jours=UNE_SUR_DEUX) as a:
        a.b.ev("localStorage.removeItem('justdo-jour-fete');document.querySelector('#plan-view [data-act=\"exAdd\"]').click();true")
        a.b.until("!!document.querySelector('dialog[open]')", 3)
        coche(a, 'a', 1.6)
        r.check('une fenetre est ouverte : la fete attend', a.b.ev('__fetes') == 0 and jour(a) == (1, 2, 2, 1))
        a.b.ev("document.querySelector('dialog[open]').close();true")
        r.check('... et vient quand elle se ferme', fete(a))
    with appli(DEUX, jours=UNE_SUR_DEUX) as a:
        a.b.ev("localStorage.removeItem('justdo-jour-fete');window.__cache=true;"
               "Object.defineProperty(document,'hidden',{configurable:true,get:function(){return window.__cache}});true")
        coche(a, 'a', 1.6)
        r.check('appli en arriere-plan : pareil', a.b.ev('__fetes') == 0)
        a.b.ev('window.__cache=false;true')
        r.check('... elle est la au retour', fete(a))
    with appli(DEUX, jours=UNE_SUR_DEUX) as a:
        a.b.ev("localStorage.removeItem('justdo-jour-fete');true")
        coche(a, 'a')
        coche(a, 'a', 1.6)
        r.check('decochee aussitot : pas de fete', a.b.ev('__fetes') == 0 and jour(a) == (1, 2, 1, 0), jour(a))
        p = a.lit('discipline-plan')
        for x in p['agenda'][LUNDI]:
            x['done'] = True
        a.ecrit(discipline_plan=p)
        a.b.ev('window.planReload();true')
        a.b.wait(1.6)
        r.check('reussie sur un autre appareil : l\'etoile, sans fete', jour(a) == (1, 2, 2, 1) and a.b.ev('__fetes') == 0 and
                has(a.b, P + '.dj-jour.is-win'), [jour(a), a.b.ev('__fetes')])

    print('[Calme, petit ecran, anglais]')
    for nom, k in (('mode Performance', {'extra': met(perf=True)}), ('360 x 640, anglais', {'tel': (360, 640), 'lang': 'en'}),
                   ('1366 x 670', {'ecran': (1366, 670)})):
        kk = dict(k)
        with appli(DEUX, jours=UNE_SUR_DEUX, **kk) as a:
            a.b.ev("localStorage.removeItem('justdo-jour-fete');true")
            coche(a, 'a')
            fete(a)
            a.b.until("!!document.querySelector('#fete-ov.show')", 4)
            a.b.wait(0.35)
            a.pose()
            o = a.b.ev("""(function(){var W=innerWidth,H=innerHeight,o=[];
              document.querySelectorAll('.rc-an,.rc-t,.rc-m,.rc-sem li,#fete-ov .fete-tap').forEach(function(e){var q=e.getBoundingClientRect();
              if(q.left<0||q.right>W||q.top<0||q.bottom>H||(+getComputedStyle(e).opacity<.9&&!e.matches('.fete-tap')))o.push(e.className||e.tagName)});return o})()""")
            r.check('%s : tout est la, rien ne depasse' % nom, o == [], o)
            if 'extra' in k:
                r.check('... sans mouvement', a.b.ev("document.getElementById('fete-ov').classList.contains('calm')&&"
                                                     "!document.querySelector('.rc-ov .fete-sp i')"))
            if k.get('lang'):
                r.check('... en anglais', a.t('.rc-t') == 'You won the day' and a.t('.rc-m') == 'Your first one. More to come.',
                        [a.t('.rc-t'), a.t('.rc-m')])
                a.b.shot('v1180-2-fete-360')

# ==========================================================================
if partie(2):
    print('[Une seule fete pour la serie et la journee]')
    UNE = semaine(agenda={LUNDI: [tache('a', 'DM de maths', top=True)]})
    ZERO = {LUNDI: {'n': 1, 'f': 0, 'w': 0, 'ok': 1, 'p': 1, 'i': {'a': 0}, 'ts': 1}}
    with appli(UNE, jours=ZERO, extra=SANS_FETE + met(pomo_stats=focus_faits(j0103={'Maths': 50}))) as a:
        a.b.ev(SANS_FETE + 'true')
        coche(a, 'a')
        r.check('la flamme, puisque la serie est securisee', fete(a) and has(a.b, '#fete-ov .fete-fl') and
                not has(a.b, '#fete-ov.rc-ov'))
        a.b.until("!!document.querySelector('#fete-ov .rc-plus')", 1)
        a.b.wait(1.7)
        r.check('... et la journee reussie, sur le meme ecran', a.t('#fete-ov .rc-plus') == 'Journée réussie' and
                'Série sécurisée'.upper() in a.t('#fete-ov').upper(), a.t('#fete-ov'))
        a.b.shot('v1180-3-deux-en-un')
        finie(a, 4)
        a.b.wait(2.5)
        r.check('rien ne s\'ouvre apres', a.b.ev('__fetes') == 1, a.b.ev('__fetes'))
        r.check('les deux sont notees', a.b.ev("[localStorage.getItem('justdo-fete'),localStorage.getItem('justdo-jour-fete')]") ==
                [LUNDI, LUNDI])
    print('[Les deux, a des moments differents]')
    with appli(DEUX, jours={LUNDI: dict(UNE_SUR_DEUX[LUNDI], f=0, i={'a': 0, 'b': 0})}, extra=SANS_FETE) as a:
        p = a.lit('discipline-plan')
        p['agenda'][LUNDI][1].update(done=False)
        p['agenda'][LUNDI][1].pop('doneOn')
        a.ecrit(discipline_plan=p)
        a.b.ev(SANS_FETE + 'true')
        a.recharge()
        a.va('plan')
        a.b.ev(SANS_FETE + 'true')
        coche(a, 'a')
        r.check('premiere action du jour : la flamme seule', fete(a) and has(a.b, '#fete-ov .fete-fl') and
                not has(a.b, '#fete-ov .rc-plus'))
        a.b.ev("document.getElementById('fete-ov').click();true")
        finie(a, 2)
        a.b.wait(1.5)
        coche(a, 'b')
        r.check('la derniere importante : la journee', fete(a) and has(a.b, '#fete-ov.rc-ov') and a.b.ev('__fetes') == 2,
                a.b.ev('__fetes'))

    print('[La phrase, avec ses vrais chiffres]')
    with appli(DEUX, jours={}) as a:
        def dit(d, k=LUNDI):
            a.ecrit(jours={'v': 1, 'd': d})
            return nb(a.b.ev('JustDoRecompense.mot(%s)' % J(k)))

        r.check('la premiere', dit({LUNDI: W}) == 'Ta première. Il y en aura d\'autres.', dit({LUNDI: W}))
        cinq = {'2026-12-%02d' % i: W for i in (1, 2, 3, 4)}
        r.check('un palier', dit(dict(cinq, **{LUNDI: W})) == '5 journées réussies en tout.')
        r.check('la premiere du mois', dit({'2026-12-30': W, LUNDI: W}) == 'La première de ce mois-ci.')
        sept = {'2027-01-%02d' % i: W for i in range(4, 11)}
        r.check('toute la semaine', dit(sept, '2027-01-10') == 'Sept sur sept cette semaine.', dit(sept, '2027-01-10'))
        mieux = dict({'2026-12-%02d' % i: W for i in (1, 2, 3)}, **{'2027-01-%02d' % i: W for i in (1, 2, 4, 6)})
        r.check('le meilleur mois, dit une seule fois', dit(mieux, '2027-01-06') == 'C\'est ton meilleur mois.' and
                dit(dict(mieux, **{'2027-01-08': W}), '2027-01-08') == '5 journées réussies en janvier.',
                [dit(mieux, '2027-01-06'), dit(dict(mieux, **{'2027-01-08': W}), '2027-01-08')])

# ==========================================================================
if partie(3):
    print('[Le calendrier]')
    D = {'2026-12-%02d' % i: W for i in (1, 2, 3, 5, 6, 8, 9)}
    D.update({'2026-12-04': PARTIE, '2026-12-07': RATEE, '2026-11-20': W, '2027-01-02': W, HIER: PARTIE})
    with appli(DEUX, jours=dict(UNE_SUR_DEUX, **D), vue='prog', ecran=(1366, 700)) as a:
        def jours_(cls):
            return [int(x) for x in a.tous('.rc-d.%s' % cls)]

        r.check('il est juste sous la serie', a.b.ev("[...document.querySelectorAll('#prog-view .pg-card')].findIndex("
                                                     "x=>x.classList.contains('rc'))") == 1)
        r.check('janvier : une reussie, deux en partie, aujourd\'hui marque', a.t('.rc-mois b').lower() == 'janvier 2027' and
                jours_('win') == [2] and jours_('part') == [3, 4] and jours_('auj') == [4],
                [jours_('win'), jours_('part'), jours_('auj')])
        r.check('31 jours, et le 1er est un vendredi', len(a.tous('.rc-d')) == 31 and
                a.b.ev("document.querySelectorAll('.rc-g > i').length") == 4)
        r.check('les chiffres', a.t('.rc-n') == '1 journée réussie en janvier' and 'décembre · 7' in a.t('.rc-l') and
                a.t('.rc-l li:last-child b') == '9', a.t('.rc-tx'))
        r.check('pas de mois suivant', a.b.ev("document.querySelector('[data-rc=apres]').disabled"))
        a.b.shot('v1180-4-calendrier')
        a.clic('[data-rc="avant"]')
        r.check('decembre', a.t('.rc-mois b').lower() == 'décembre 2026' and jours_('win') == [1, 2, 3, 5, 6, 8, 9] and
                jours_('part') == [4] and a.t('.rc-n') == '7 journées réussies en décembre', a.t('.rc-tx'))
        r.check('une journee ratee reste un jour comme un autre', a.b.ev(
            "[...document.querySelectorAll('.rc-d')].find(x=>x.innerText.trim()==='7').className") == 'rc-d')
        r.check('le clavier garde sa place', a.b.ev("document.activeElement.getAttribute('data-rc')") in ('avant', None))
        a.clic('[data-rc="avant"]')
        r.check('pas avant la premiere', a.t('.rc-mois b').lower() == 'novembre 2026' and
                a.b.ev("document.querySelector('[data-rc=avant]').disabled"))
        a.clic('[data-rc="apres"]')
        r.check('au survol, le jour dit ce qui a ete fait', a.b.ev("document.querySelector('.rc-d.part').title") ==
                'vendredi 4 décembre : 1 importante faite sur 2', a.b.ev("document.querySelector('.rc-d.part').title"))
        a.clic('.rc-d.win[data-k="2026-12-05"]', 0.8)
        r.check('toucher un jour l\'ouvre dans Discipline', a.t(P + '.pl-day-head h3') == 'Samedi 5 décembre' and
                a.t(P + '.dj-bilan') == 'Journée réussie', a.t(P + '.pl-day-head'))
        a.clic(P + '[data-act="view"][data-v="month"]', 0.5)
        r.check('vue Mois : une etoile par journee reussie, et sa legende', a.b.ev(
            "document.querySelectorAll('#plan-view .pl-mcell:not(.is-out).is-win > .dj-s').length") == 7 and
                'Journée réussie' in a.t(P + '.pl-legend'), a.t(P + '.pl-legend'))
        a.b.shot('v1180-5-mois')

    print('[Il suit ce qui se passe]')
    with appli(DEUX, jours=UNE_SUR_DEUX, vue='prog') as a:
        r.check('rien encore : comment gagner la premiere', 'la première est à toi' in a.t('.rc-tx') and
                a.t('.rc-go') == 'Voir ma journée', a.t('.rc-tx'))
        a.b.ev("localStorage.removeItem('justdo-jour-fete');window.JustDoPlan.checkRef('%s|a');true" % LUNDI)
        fete(a)
        finie(a, 5)
        r.check('reussie pendant qu\'on le regarde : l\'etoile arrive', a.b.until(
            "!!document.querySelector('.rc-d.auj.win')", 2) and a.t('.rc-n') == '1 journée réussie en janvier', a.t('.rc-tx'))
        a.ecrit(jours={'v': 1, 'd': {LUNDI: W, '2027-01-01': W}})
        a.b.ev("window.JustDoRecompense.paint();true")
        r.check('apres une synchro aussi', a.t('.rc-n') == '2 journées réussies en janvier', a.t('.rc-tx'))
    with appli(DEUX, jours=UNE_SUR_DEUX, vue='prog') as a:
        a.clic('.rc-go', 0.6)
        r.check('« Voir ma journée » mene a Discipline', has(a.b, '#plan-view:not(.hidden) .dj-jour'))
    LISTE = {'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {LUNDI: [tache('a', 'DM de maths')]}}
    with appli(LISTE, jours=D, vue='prog') as a:
        r.check('vue Liste : pas de page par jour, donc rien a toucher', not has(a.b, 'button.rc-d') and
                has(a.b, '.rc-d.win[role="img"]'))

    print('[Petits ecrans, anglais]')
    for taille, lang in (((360, 740), 'en'), ((375, 667), 'fr'), ((390, 844), 'fr')):
        with appli(DEUX, jours=dict(UNE_SUR_DEUX, **D), vue='prog', tel=taille, lang=lang) as a:
            a.pose()
            o = a.b.ev("""(function(){var W=innerWidth,o=[];document.querySelectorAll('.rc *').forEach(function(e){var q=e.getBoundingClientRect();
              if(q.width&&!e.closest('svg')&&(q.left<0||q.right>W+1))o.push(e.className||e.tagName)});
              var n=document.querySelector('.rc-nav').getBoundingClientRect(),d=document.querySelector('.rc-d').getBoundingClientRect();
              return [document.documentElement.scrollWidth<=W,o.slice(0,4),Math.round(n.width),Math.round(d.width)]})()""")
            r.check('%d px : rien ne depasse, et les jours restent grands' % taille[0], o[0] and not o[1] and o[2] >= 40 and
                    o[3] >= 38, o)
            if lang == 'en':
                r.check('... en anglais', a.t('.rc-top .pg-k').upper() == 'DAYS WON' and a.t('.rc-n') == '1 day won in January' and
                        a.t('.rc-mois b') == 'January 2027', a.t('.rc'))
                a.b.shot('v1180-6-calendrier-360')

# ==========================================================================
# Samedi 2 : quelque chose ; dimanche 3 : rien ; lundi 4 : on ouvre
VOCAB = 'Vocabulaire d\'anglais'


def reprise(**k):
    k.setdefault('agenda', {HIER: [tache('h1', VOCAB)], LUNDI: [
        tache(), tache('tk2', 'Ranger mon sac', cat='hobby'), tache('tk3', 'Dentiste', cat='hobby', start=mn('19:00'), end=mn('19:30'))]})
    k.setdefault('exams', [controle('2027-01-15', 'Maths', 'ex_b2')])
    return semaine(**k)


FAIT = met(pomo_stats=focus_faits(j0102={'Maths': 50}))
PT = P + '.dj-jour.pt '


def petite(a, k=LUNDI):
    return [x for x in a.lit('discipline-plan')['agenda'].get(k, []) if x['id'].startswith('dx10_')]


if partie(4):
    print('[Le lendemain d\'un jour sans rien]')
    with appli(reprise(), extra=FAIT) as a:
        r.check('une seule chose, dix minutes', a.t(PT + 'h4') == 'On repart doucement' and a.t(PT + '.dj-ring') == '10 min' and
                a.tous(PT + '.dj-imp b') == [VOCAB] and a.t(PT + '.dj-imp small') == 'cours demain à 11:10', a.t(PT))
        r.check('sans reproche', 'Pas besoin de rattraper hier.' in a.t(PT + '.dj-but') and
                '10 minutes suffisent pour réussir ta journée' in a.t(PT + '.dj-but'), a.t(PT + '.dj-but'))
        r.check('le reste est range, pas efface', a.t(P + '.pt-reste') == 'Le reste de ta journée · 3 choses' and
                not has(a.b, P + '.pl-todo .pl-task') and not has(a.b, P + '.pl-now'), a.t(P + '.dj-cols'))
        r.check('un rendez-vous reste affiche', a.tous(P + '.pl-tl .pl-ev-title') == ['Dentiste'], a.tous(P + '.pl-tl .pl-ev-title'))
        r.check('regarder n\'enregistre rien', a.lit('jours') is None and a.lit('discipline-plan')['updated'] == 1)
        a.b.shot('v1180-7-reprise')
        a.b.ev(SANS_FETE + 'true')
        a.clic(PT + '[data-act="ptGo"]', 0.8)
        e = a.etat
        r.check('« Commencer » : un focus de dix minutes part', e['run'] and e['dur'] == 600 and e['mini'] == 1 and
                a.b.ev('JustDoPomo.get().title') == VOCAB, e)
        r.check('la petite tache est notee, seule importante du jour', len(petite(a)) == 1 and petite(a)[0]['title'] ==
                '10 min · ' + VOCAB and jour(a) == (1, 1, 0, 0), [petite(a), jour(a)])
        a.va('plan')
        r.check('en route : « Voir le minuteur »', a.t(PT + 'h4') == 'C\'est parti' and a.t(PT + '.dj-yes') == 'Voir le minuteur',
                a.t(PT))
        a.passe(600)
        r.check('dix minutes plus tard : la serie et la journee, d\'un seul ecran', fete(a, 6) and a.b.until(
            "!!document.querySelector('#fete-ov .rc-plus')", 2) and has(a.b, '#fete-ov .fete-fl'))
        finie(a, 6)
        r.check('la journee est reussie, la serie repart', jour(a) == (1, 1, 1, 1) and petite(a)[0]['done'] and
                a.b.ev('JustDoSerie.get().todayOn') and a.stats['minByDay'][LUNDI] == 10, [jour(a), a.stats.get('minByDay')])
        r.check('la vraie tache, elle, reste a finir', not agenda(a, HIER)[VOCAB]['done'] and a.b.ev('__fetes') == 1)
        r.check('le minuteur propose de continuer', a.b.ev(
            "(setView('pomo'),document.querySelector('.pomo-ask b').innerText)") == '10 minutes de faites. Tu continues ?',
            a.t('.pomo-ask'))
        r.check('... jusqu\'au pomodoro entier', a.t('.pomo-ask span') == 'Encore 15 min et c\'est un pomodoro complet.',
                a.t('.pomo-ask span'))
        a.va('plan')
        r.check('la page dit qu\'on peut s\'arreter la', a.t(PT + 'h4') == 'Journée réussie' and 'Tu peux t\'arrêter là' in
                a.t(PT + '.dj-but') and a.t(PT + '.dj-yes') == 'Continuer avec mon plan', a.t(PT))
        a.b.shot('v1180-8-reprise-faite')
        a.clic(PT + '.dj-yes', 0.5)
        r.check('continuer : le plan normal, et la journee reste reussie', not has(a.b, PT) and has(a.b, P + '.dj-jour.is-win') and
                jour(a) == (1, 1, 1, 1) and 'DM de maths' in a.tous(P + '.pl-todo .pl-task-t'), [jour(a), a.tous(P + '.pl-todo .pl-task-t')])
        a.recharge()
        a.va('plan')
        r.check('page rechargee : pareil', not has(a.b, PT) and jour(a) == (1, 1, 1, 1))

    print('[Mon plan normal]')
    with appli(reprise(), extra=FAIT) as a:
        a.clic(PT + '[data-act="ptTout"]', 0.5)
        r.check('un toucher : les importantes du jour, comme d\'habitude', not has(a.b, PT) and
                has(a.b, P + '.dj-jour [data-act="jrOui"]') and a.tous(P + '.dj-jour .dj-imp b') == ['DM de maths', VOCAB] and
                has(a.b, P + '.pl-now'), a.t(P + '.dj-hero'))
        r.check('rien de cree, rien de choisi', petite(a) == [] and jour(a)[0] == 0 and jour(a)[3] == 0, a.lit('jours'))
        a.recharge()
        a.va('plan')
        r.check('retenu pour la journee', not has(a.b, PT))
    with appli(reprise(), extra=FAIT) as a:
        a.clic(PT + '[data-act="ptTout"]', 0.3)
        a.message('plan normal')
        a.b.ev("document.querySelector('.jd-toast button').click();true")
        a.b.wait(0.5)
        r.check('« Juste 10 min » revient en arriere', has(a.b, PT + '[data-act="ptGo"]'), a.t(P + '.dj-hero'))
        a.clic(PT + '[data-act="ptGo"]', 0.6)
        a.passe(200)
        a.b.ev("setView('pomo');document.getElementById('p-skip').click();true")
        a.b.wait(0.6)
        a.va('plan')
        r.check('arretee au bout de trois minutes : elles comptent', a.t(PT + 'h4') ==
                'Encore 7 min, et ta journée est réussie' and a.t(PT + '.dj-ring') == '7 min' and
                a.t(PT + '.dj-yes') == 'Finir mes 10 min', a.t(PT))
        a.clic(PT + '[data-act="ptGo"]', 0.6)
        r.check('... on repart pour sept', a.etat['dur'] == 420 and a.etat['run'] and len(petite(a)) == 1, a.etat)
        a.va('plan')
        a.clic(PT + '[data-act="ptTout"]', 0.5)
        r.check('plan normal en route : la petite tache s\'en va, rien d\'autre ne change', petite(a) == [] and
                sorted(agenda(a)) == ['DM de maths', 'Dentiste', 'Ranger mon sac'] and VOCAB in agenda(a, HIER), agenda(a))

    print('[Autrement qu\'avec le minuteur]')
    with appli(reprise(), extra=FAIT) as a:
        a.clic(PT + '[data-act="ptOk"]', 0.6)
        r.check('cochee a la main : reussie aussi, et la serie compte', jour(a) == (1, 1, 1, 1) and
                a.b.ev('JustDoSerie.get().todayOn') and a.t(PT + 'h4') == 'Journée réussie', [jour(a), a.t(PT)])
        a.clic(PT + '[data-act="ptOk"]', 0.6)
        r.check('decochee : a refaire', jour(a) == (1, 1, 0, 0) and a.t(PT + 'h4') == 'On repart doucement', [jour(a), a.t(PT)])
        a.b.ev("window.pomoFocus({title:'Autre chose'});true")
        a.b.wait(0.5)
        a.passe(25 * 60)
        r.check('un pomodoro sur autre chose la fait aussi', a.b.until(
            "JSON.parse(localStorage.getItem('justdo-jours')).d['%s'].w===1" % LUNDI, 8), jour(a))
    with appli(reprise(agenda={LUNDI: [tache(start=mn('18:00'), end=mn('18:30'))]}, exams=[], blocs={}), extra=FAIT) as a:
        r.check('une tache a heure fixe : elle est la source, et reste dans la suite', a.tous(PT + '.dj-imp b') == ['DM de maths'] and
                a.tous(P + '.pl-tl .pl-ev-title') == ['DM de maths'], a.t(P + '.pl-day'))
        a.clic(PT + '[data-act="ptGo"]', 0.6)
        a.passe(130)
        a.b.ev("JustDoPomo.toggle();true")
        a.va('plan')
        r.check('en pause : « Reprendre », et les minutes faites sont la', a.t(PT + '.dj-yes') == 'Reprendre' and
                a.t(PT + '.dj-ring') == '8 min', a.t(PT))
        a.clic(PT + '[data-act="ptGo"]', 0.6)
        r.check('... on repart la ou on en etait', a.etat['run'] and a.etat['dur'] == 600 and 460 < a.etat['rem'] <= 470, a.etat)
        a.va('plan')
        a.clic(P + '.pl-tl .pl-chk', 0.7)
        r.check('la vraie tache est finie : la journee aussi', agenda(a)['DM de maths']['done'] and petite(a)[0]['done'] and
                jour(a) == (1, 1, 1, 1), [agenda(a), jour(a)])

# ==========================================================================
if partie(5):
    print('[Quand ?]')
    hier_fait = reprise(agenda={HIER: [tache('h1', VOCAB, done=True, doneOn=HIER)], LUNDI: [tache()]})
    for nom, plan, extra, oui in (
            ('hier a compte', hier_fait, FAIT, False),
            ('tout nouveau, sans passe', reprise(), '', False),
            ('deja dix minutes aujourd\'hui', reprise(), met(pomo_stats=focus_faits(j0102={'Maths': 50}, j0104={'Maths': 10})), False),
            ('cinq minutes seulement', reprise(), met(pomo_stats=focus_faits(j0102={'Maths': 50}, j0104={'Maths': 5})), True),
            ('absent depuis deux semaines', reprise(), met(pomo_stats={'v': 2, 'byDay': {'2026-12-21': 1}, 'minByDay': {'2026-12-21': 50},
                                                                      'history': {'2026-12-21': 1}}), True)):
        with appli(plan, extra=extra) as a:
            r.check('%s : %s' % (nom, 'oui' if oui else 'non'), has(a.b, PT) == oui, a.t(P + '.dj-hero'))
            if nom.startswith('cinq'):
                r.check('... « Encore 5 min »', a.t(PT + 'h4') == 'Encore 5 min, et ta journée est réussie', a.t(PT))
            if nom.startswith('absent'):
                r.check('... « les jours manqués »', 'rattraper les jours manqués' in a.t(PT + '.dj-but'), a.t(PT + '.dj-but'))
    with appli(reprise(), extra=FAIT) as a:
        a.clic(P + '[data-act="pick"][data-k="2027-01-05"]', 0.5)
        r.check('les autres jours ne changent pas', not has(a.b, PT) and len(a.tous(P + '.pl-tl .pl-ev')) > 4)
        a.va('home')
        r.check('l\'accueil le dit aussi', a.t('.hm-now-pr') == '10 min suffisent aujourd\'hui', a.t('.hm-now-pr'))

    print('[Pas faite : elle ne traine pas]')
    with appli(reprise(), extra=FAIT) as a:
        a.clic(PT + '[data-act="ptGo"]', 0.5)
        a.b.ev("document.getElementById('p-reset').click();true")
        a.b.wait(0.4)
        r.check('elle existe', len(petite(a)) == 1)
        a.croix(86400)
        a.ouvre(vue='plan')
        r.check('le lendemain, elle n\'y est plus ; les vraies taches, si', petite(a) == [] and petite(a, '2027-01-05') == [] and
                'DM de maths' in agenda(a) and VOCAB in agenda(a, HIER), [agenda(a), agenda(a, '2027-01-05')])
        r.check('on repart doucement, encore', a.t(PT + 'h4') == 'On repart doucement' and 'les jours manqués' in a.t(PT + '.dj-but'),
                a.t(PT))

    print('[La vue Liste]')
    LISTE = {'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {
        '2027-01-02': [tache('z', 'Lire le chapitre 2', done=True, doneOn='2027-01-02')],
        HIER: [tache('h1', VOCAB, top=True), tache('h3', 'Exposé', top=True)], LUNDI: [tache()]}}
    with appli(LISTE) as a:
        r.check('une seule chose, puis la ligne pour ajouter', a.t(PT + 'h4') == 'On repart doucement' and
                len(a.tous(PT + '.dj-imp b')) == 1 and has(a.b, P + '.pl-quick') and not has(a.b, P + '.pl-lsec'), a.t(P))
        r.check('le reste est range', a.t(P + '.pt-reste') == 'Le reste de ta journée · 3 choses', a.t(P + '.pt-reste'))
        a.b.shot('v1180-9-reprise-liste')
        a.clic(PT + '[data-act="ptGo"]', 0.5)
        r.check('dans Focus, la petite tache n\'est pas en double', a.b.ev(
            "JustDoPlan.todayTasks().some(x=>/^10 min/.test(x.title))") is False)
        a.passe(600)
        a.b.until("JSON.parse(localStorage.getItem('justdo-jours')).d['%s'].w===1" % LUNDI, 8)
        a.va('plan')
        r.check('dix minutes : reussie', jour(a) == (1, 1, 1, 1) and a.t(PT + 'h4') == 'Journée réussie', [jour(a), a.t(PT)])
        a.clic(PT + '.dj-yes', 0.6)
        r.check('le plan normal revient, avec ses etoiles', {VOCAB, 'Exposé'} <= set(a.tous(P + '.pl-ltop .pl-task-t')) and
                jour(a) == (1, 1, 1, 1), [a.t(P + '.pl-ltop'), jour(a)])
    vide = {'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {
        '2027-01-02': [tache('z', 'Lire le chapitre 2', done=True, doneOn='2027-01-02')]}}
    with appli(vide) as a:
        r.check('rien de note : dix minutes sur ce qu\'on veut', a.t(PT + '.dj-imp b') == 'Mes 10 minutes' and
                a.t(PT + '.dj-imp small') == 'sur ce que tu veux' and not has(a.b, P + '.pt-reste'), a.t(PT))
        a.clic(PT + '[data-act="ptGo"]', 0.6)
        r.check('... et elles partent', a.etat['run'] and a.b.ev('JustDoPomo.get().title') == 'Mes 10 minutes' and
                petite(a)[0]['title'] == 'Mes 10 minutes', petite(a))

    print('[PC portable, telephone, anglais]')
    with appli(reprise(), extra=FAIT, ecran=(1366, 670)) as a:
        bas = a.b.ev("Math.round(document.querySelector('#plan-view .dj-hero').getBoundingClientRect().bottom)")
        r.check('1366 x 670 : tout tient sans defiler', bas < 600, bas)
    for taille, lang in (((360, 740), 'en'), ((390, 844), 'fr')):
        with appli(reprise(), extra=FAIT, tel=taille, lang=lang) as a:
            a.pose()
            o = a.b.ev("""(function(){var W=innerWidth,o=[];document.querySelectorAll('#plan-view .dj-hero *, #plan-view .pt-reste').forEach(function(e){
              var q=e.getBoundingClientRect();if(q.width&&!e.closest('svg')&&(q.left<0||q.right>W+1))o.push(e.className||e.tagName)});
              var b=[...document.querySelectorAll('#plan-view .pt .dj-acts button, #plan-view .pt-reste')].map(function(e){return Math.round(e.getBoundingClientRect().height)});
              return [document.documentElement.scrollWidth<=W,o.slice(0,4),Math.min.apply(null,b)]})()""")
            r.check('%d px : rien ne depasse, et tout se touche au doigt' % taille[0], o[0] and not o[1] and o[2] >= 44, o)
            if lang == 'en':
                r.check('... en anglais', a.t(PT + 'h4') == 'Let\'s start small' and 'catch up on yesterday' in a.t(PT + '.dj-but') and
                        a.tous(PT + '.dj-acts button') == ['Start', 'My usual plan'] and
                        a.t(P + '.pt-reste') == 'The rest of your day · 3 things', [a.t(P + '.dj-hero'), a.t(P + '.pt-reste')])
                a.b.shot('v1180-10-reprise-360')


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
