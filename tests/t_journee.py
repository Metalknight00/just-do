# @parties-5
# La journee reussie (1.16.0) : l'app propose 1 a 3 taches importantes, on dit
# oui, on en change ou on en coche une ; quand elles sont faites, la journee est
# reussie et le reste est du bonus. En grand, en haut du planning : maintenant,
# et ou on en est. Le bouton « Plus » range ce qui sert rarement.
# La page croit etre le lundi 4 janvier 2027 a 16:20.
import sys
from cdp import Report
from outils import J, has, partie
from outils_appli import Appli, errs, met, nb
from outils_semaine import LUNDI, VEILLE, controle, focus_faits, mn, semaine, tache

r = Report()
P = '#plan-view '
HIER = '2027-01-03'
CARTE = P + '.dj-jour '
PHILO = 'Révision Philosophie'
VOCAB = 'Vocabulaire d\'anglais'


def donnees(**k):
    k.setdefault('agenda', {
        HIER: [tache('h1', VOCAB), tache('h2', 'Appeler mamie', cat='hobby', done=True)],
        LUNDI: [tache(), tache('tk2', 'Ranger mon sac', cat='hobby', done=True),
                tache('tk3', 'Dentiste', cat='hobby', start=mn('19:00'), end=mn('19:30')),
                tache('tk4', 'Lire 10 pages', cat='hobby')]})
    k.setdefault('exams', [controle('2027-01-06'), controle('2027-01-15', 'Maths', 'ex_b2')])
    return semaine(**k)


# ce que la page annonce (plan-jour.js previent les autres modules)
ECOUTE = ("window.addEventListener('DOMContentLoaded',function(){window.__jour=[];"
          "document.addEventListener('justdo:jour',function(e){__jour.push(e.detail.k)})});")


def planning(plan=None, h=16, m=20, **k):
    extra = met(discipline_plan=plan or donnees(), pomo_stats=focus_faits(j0102={'Maths': 50}, **VEILLE))
    k.setdefault('vue', 'plan')
    k.setdefault('avant', (ECOUTE,))
    return Appli(extra=extra + k.pop('extra', ''), depart=(2027, 1, 4, h, m), **k)


def importantes(a):
    return a.tous(CARTE + '.dj-imp b')


def raisons(a):
    return a.tous(CARTE + '.dj-imp small')


def jour(a, k=LUNDI):
    """Ce que jours.js a retenu : (choisies, combien, faites, reussie)."""
    j = ((a.lit('jours') or {}).get('d') or {}).get(k)
    return j and (j.get('ok', 0), j['n'], j['f'], j['w'])


def agenda(a, k=LUNDI):
    return {x['title']: x for x in a.lit('discipline-plan')['agenda'].get(k, [])}


def coche(a, titre, t=0.4):
    """Coche (ou decoche) une ligne de la carte du jour."""
    a.b.ev("[...document.querySelectorAll('#plan-view .dj-imp li')].find(x=>x.querySelector('b').innerText===%s)"
           ".querySelector('.pl-chk').click();true" % J(titre))
    a.b.wait(t)


def annonces(a):
    return a.b.ev('__jour')


def etoile(a, k=LUNDI):
    return has(a.b, P + '.pl-sd[data-k="%s"] i.win' % k)


def points(a):
    return a.b.ev('window.rangsStats().points')


# ==========================================================================
if partie(1):
    print('[Le matin, l\'app propose]')
    with planning() as a:
        r.check('trois taches : une du jour, une d\'hier pas faite, le controle qui approche',
                sorted(importantes(a)) == sorted(['DM de maths', VOCAB, PHILO]), importantes(a))
        r.check('... et dit pourquoi', sorted(raisons(a)) == sorted(
            ['à faire aujourd\'hui', 'cours demain à 11:10', 'contrôle dans 2 jours']), raisons(a))
        r.check('le but est ecrit', a.t(CARTE + 'h4') == 'Tes 3 importantes du jour' and
                a.t(CARTE + '.dj-but') == 'Fais-les, et ta journée est réussie.', a.t(CARTE))
        r.check('le reste est du bonus', a.tous(P + '.pl-todo .pl-task-t') == ['Lire 10 pages', 'Ranger mon sac'] and
                'pas obligatoire' in a.t(P + '.dj-h'), a.tous(P + '.pl-todo .pl-task-t'))
        r.check('regarder n\'enregistre rien', a.lit('jours') is None and a.lit('discipline-plan')['updated'] == 1)
        pts = points(a)
        a.b.shot('v1160-1-propose')

        print('[« Ça me va »]')
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        ag = agenda(a)
        r.check('le choix est garde', jour(a) == (1, 3, 0, 0), a.lit('jours'))
        r.check('la tache d\'hier passe a aujourd\'hui, et la revision du controle est creee',
                VOCAB not in agenda(a, HIER) and ag[VOCAB].get('late') == 1 and ag[PHILO]['id'] == 'rv_a1_2' and
                [x for x in ag if ag[x].get('top')] and sum(1 for x in ag.values() if x.get('top')) == 3, ag)
        r.check('le reste ne bouge pas', 'Appeler mamie' in agenda(a, HIER) and not ag['Dentiste'].get('top') and
                ag['Dentiste']['start'] == mn('19:00'), ag['Dentiste'])
        r.check('« 3 à faire », un anneau a 0/3', a.t(CARTE + 'h4') == '3 à faire pour réussir ta journée' and
                a.t(CARTE + '.dj-ring b') == '0/3', a.t(CARTE))
        r.check('celle du moment est marquee', a.t(CARTE + '.is-now') == 'DM de maths maintenant' and
                has(a.b, P + '.pl-now .dj-lead'), a.t(CARTE + '.is-now'))
        a.b.shot('v1160-2-choisi')
        a.recharge()
        a.va('plan')
        r.check('page rechargee : le meme choix', jour(a) == (1, 3, 0, 0) and len(importantes(a)) == 3 and
                a.t(CARTE + '.dj-ring b') == '0/3', importantes(a))

        print('[Les faire]')
        coche(a, 'DM de maths')
        r.check('une de faite : « Encore 2 »', a.t(CARTE + 'h4') == 'Encore 2 pour réussir ta journée' and
                a.t(CARTE + '.dj-ring b') == '1/3' and jour(a) == (1, 3, 1, 0), a.t(CARTE))
        r.check('un arc d\'or de plus', a.b.ev("document.querySelectorAll('#plan-view .dj-ring .ok').length") == 1)
        r.check('pas encore d\'etoile, rien d\'annonce', not etoile(a) and annonces(a) == [], annonces(a))
        coche(a, VOCAB)
        coche(a, PHILO, 0.8)
        r.check('les trois : journee reussie', a.t(CARTE + 'h4') == 'Journée réussie' and
                has(a.b, P + '.dj-jour.is-win') and jour(a) == (1, 3, 3, 1), [a.t(CARTE), jour(a)])
        r.check('... annoncee une fois', annonces(a) == [LUNDI], annonces(a))
        r.check('... avec son etoile dans la semaine, lue aussi a voix haute', etoile(a) and 'journée réussie' in
                a.b.ev("document.querySelector('#plan-view .pl-sd.is-today').getAttribute('aria-label')"))
        a.b.shot('v1160-3-reussie')
        r.check('le bonus reste, sans etoile a choisir', 'Lire 10 pages' in a.tous(P + '.pl-todo .pl-task-t') and
                not has(a.b, P + '.pl-todo .pl-star'), a.tous(P + '.pl-todo .pl-task-t'))
        a.b.ev("(function(){var i=document.querySelector('#plan-view .pl-quick input');i.value='Arroser les plantes';"
               "i.form.requestSubmit()})();true")
        a.b.wait(0.5)
        r.check('une tache de plus ne la fait pas perdre', jour(a) == (1, 3, 3, 1) and has(a.b, P + '.dj-jour.is-win') and
                'Arroser les plantes' in a.tous(P + '.pl-todo .pl-task-t'), jour(a))
        coche(a, VOCAB)
        r.check('decocher : elle ne l\'est plus', jour(a) == (1, 3, 2, 0) and not etoile(a) and
                a.t(CARTE + 'h4') == 'Encore 1 pour réussir ta journée', [jour(a), a.t(CARTE + 'h4')])
        coche(a, VOCAB)
        r.check('aucun point de plus que pour les taches elles-memes', a.b.ev(
            "(function(){var s=window.rangsStats().points,v=localStorage.getItem('justdo-jours');"
            "localStorage.removeItem('justdo-jours');var t=window.rangsStats().points;"
            "localStorage.setItem('justdo-jours',v);return s===t})()"), [pts, points(a)])

    print('[Cocher ou lancer, c\'est dire oui]')
    with planning() as a:
        a.clic(P + '.pl-todo .pl-task:not(.is-done) .pl-chk')
        r.check('cocher du bonus ne choisit rien', has(a.b, CARTE + '[data-act="jrOui"]') and jour(a) is None,
                a.t(CARTE + 'h4'))
        coche(a, 'DM de maths')
        r.check('cocher une proposee : les trois sont choisies, une est faite', jour(a) == (1, 3, 1, 0) and
                a.t(CARTE + 'h4') == 'Encore 2 pour réussir ta journée', [jour(a), a.t(CARTE + 'h4')])
    with planning() as a:
        a.clic(P + '.pl-now-ok', 0.5)
        r.check('« C\'est fait », en grand, aussi', jour(a) == (1, 3, 1, 0) and agenda(a)['DM de maths']['done'],
                [jour(a), a.t(CARTE)])
    with planning() as a:
        a.b.ev("[...document.querySelectorAll('#plan-view .dj-imp li')].find(x=>x.innerText.includes('Philo'))"
               ".querySelector('.pl-focus').click();true")
        a.b.wait(0.8)
        r.check('un Focus lance sur une proposee : pareil', a.etat['run'] and a.b.ev(
            'window.JustDoPomo.get().subj') == PHILO and jour(a) == (1, 3, 0, 0), [a.etat, jour(a)])
        a.va('plan')
        r.check('... et elle est en grand, maintenant', a.t(P + '.pl-now-main b') == PHILO and
                a.t(P + '.pl-now .pl-focus') == 'Voir le minuteur', a.t(P + '.pl-now'))

if partie(2):
    print('[Changer]')
    with planning() as a:
        a.clic(CARTE + '[data-act="jrChoix"]', 0.5)
        D = 'dialog[open] '

        def choisies():
            return a.tous(D + '.dj-pick [aria-pressed="true"] b')

        def touche(titre):
            a.b.ev("[...document.querySelectorAll('dialog[open] .dj-pick button')].find(x=>x.querySelector('b')"
                   ".innerText===%s).click();true" % J(titre))
            a.b.wait(0.25)

        r.check('les proposees sont deja cochees', sorted(choisies()) == sorted(['DM de maths', VOCAB, PHILO]) and
                a.t(D + '.dj-n') == '3/3', choisies())
        L = a.tous(D + '.dj-pick b')
        r.check('puis tout ce qui peut compter : taches du jour, et les matieres des prochains cours',
                set(L[3:5]) == {'Dentiste', 'Lire 10 pages'} and 'Physique-Chimie' in L and 'Ranger mon sac' not in L, L)
        touche('Lire 10 pages')
        r.check('une quatrieme est refusee, avec un message', len(choisies()) == 3 and
                '3 au maximum' in a.message('3 au maximum'), choisies())
        touche(PHILO)
        touche('Lire 10 pages')
        a.b.shot('v1160-4-changer')
        a.b.ev("(function(){var i=document.querySelector('dialog[open] [name=neuf]');i.value='Ranger le garage';})();true")
        touche('DM de maths')
        r.check('ce qu\'on est en train d\'ecrire reste', a.b.ev(
            "document.querySelector('dialog[open] [name=neuf]').value") == 'Ranger le garage')
        a.clic(D + '[data-plus]')
        r.check('« Autre chose » s\'ajoute, deja cochee', 'Ranger le garage' in choisies() and a.t(D + '.dj-n') == '3/3',
                choisies())
        r.check('rien n\'est encore enregistre', a.lit('jours') is None and 'Ranger le garage' not in agenda(a))
        a.clic(D + '[type="submit"]', 0.6)
        ag = agenda(a)
        r.check('« C\'est bon » garde les trois', sorted(x for x in ag if ag[x].get('top')) == sorted(
            ['Lire 10 pages', VOCAB, 'Ranger le garage']) and jour(a) == (1, 3, 0, 0), ag)
        r.check('le controle non choisi n\'a rien cree', PHILO not in ag and a.lit('discipline-plan')['exams'][0]['offs'] == [])
        a.clic(CARTE + '[data-act="jrChoix"]', 0.5)
        touche('Ranger le garage')
        a.b.ev("document.querySelector('dialog[open]').close();true")
        a.b.wait(0.5)
        r.check('fermer garde ce qu\'on a change', jour(a) == (1, 2, 0, 0) and 'Ranger le garage' not in importantes(a),
                [jour(a), importantes(a)])
        a.clic(P + '.pl-todo .pl-star', 0.4)
        r.check('l\'etoile d\'une ligne l\'ajoute aussi', jour(a) == (1, 3, 0, 0), jour(a))
        a.clic(P + '.pl-todo .pl-star', 0.4)
        r.check('... pas une quatrieme', jour(a) == (1, 3, 0, 0) and '3 au maximum' in a.message('3 au maximum'), jour(a))

    print('[Une tache abandonnee]')
    with planning() as a:
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        coche(a, 'DM de maths')
        a.b.ev("[...document.querySelectorAll('#plan-view .dj-imp li')].find(x=>x.innerText.includes('Vocabulaire'))"
               ".querySelector('.dj-imp-m').click();true")
        a.b.wait(0.5)
        r.check('sa fenetre s\'ouvre, avec « Barrer »', 'Barrer' in a.t('dialog[open]'), a.t('dialog[open]')[:200])
        a.b.ev("[...document.querySelectorAll('dialog[open] button')].find(x=>x.innerText.trim()==='Barrer').click();true")
        a.b.wait(0.3)
        if has(a.b, 'dialog[open]'):
            a.b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
            a.b.wait(0.5)
        r.check('barree : elle ne compte plus', agenda(a)[VOCAB]['struck'] and jour(a) == (1, 2, 1, 0) and
                a.t(CARTE + 'h4') == 'Encore 1 pour réussir ta journée', [jour(a), a.t(CARTE + 'h4')])

    print('[Selon le moment]')
    with planning(h=10, m=30) as a:
        r.check('en cours : le cours en grand, sans bouton', a.t(P + '.pl-now-main b') == 'Français' and
                not has(a.b, P + '.pl-now .pl-focus') and 'encore 1h35' == a.t(P + '.pl-now-left'), a.t(P + '.pl-now'))
    with planning(donnees(exams=[]), h=17, m=35) as a:
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        r.check('20 minutes libres : une importante est proposee', a.t(P + '.pl-now-main b') == 'Temps libre' and
                a.t(P + '.dj-offre').startswith('Et si tu faisais '), a.t(P + '.pl-now'))
        r.check('... un seul bouton pour elle', not a.b.ev(
            "[...document.querySelectorAll('#plan-view .dj-imp li')].filter(x=>document.querySelector('#plan-view .dj-tag')"
            ".innerText.includes(x.querySelector('b').innerText)).some(x=>x.querySelector('.pl-focus'))"))
        nom = a.t(P + '.dj-tag').rstrip(' ?')
        a.clic(P + '.pl-now .pl-focus', 0.8)
        r.check('... et se lance d\'un geste', a.etat['run'] and a.b.ev('window.JustDoPomo.get().subj') == nom,
                [nom, a.b.ev('window.JustDoPomo.get().subj')])
    with planning(donnees(exams=[]), h=17, m=50) as a:
        r.check('5 minutes libres : non', a.t(P + '.pl-now-main b') == 'Temps libre' and not has(a.b, P + '.dj-offre'),
                a.t(P + '.pl-now'))
    for h, m, n in ((21, 0, 2), (21, 30, 1), (22, 20, 0)):
        with planning(h=h, m=m) as a:
            r.check('a %dh%02d : %d proposee%s' % (h, m, n, 's' if n > 1 else ''), len(importantes(a)) == n and
                    has(a.b, P + '.dj-jour') == (n > 0), importantes(a))
            if not n:
                r.check('... la liste « À faire » est complete', a.t(P + '.dj-h h4') == 'À faire' and
                        {'DM de maths', 'Lire 10 pages'} <= set(a.tous(P + '.pl-todo .pl-task-t')), a.t(P + '.pl-todo'))
    with planning(h=23, m=40) as a:
        r.check('apres le coucher : journee terminee, et ce qui attend demain', a.t(P + '.pl-now-main b') ==
                'Journée terminée' and 'Demain, ça commence par' in a.t(P + '.pl-now-main'), a.t(P + '.pl-now'))

    print('[Rien de prevu]')
    vide = semaine(blocs={}, timetable={'source': 'manual', 'updated': 1, 'classes': []})
    vide['routine'] = [[x for x in d if x['type'] in ('sleep', 'meal')] for d in vide['routine']]
    with planning(vide) as a:
        r.check('l\'app demande ce qui compte', a.t(CARTE + 'h4') == 'Qu\'est-ce qui compte aujourd\'hui ?' and
                jour(a) is None, a.t(P + '.dj-hero'))
        a.clic(CARTE + '[data-act="jrAjout"]', 0.5)
        r.check('... et le bouton mene au champ', a.b.ev("document.activeElement.name") == 'q')
        a.b.ev("(function(){var i=document.activeElement;i.value='Ranger la cave';i.form.requestSubmit()})();true")
        a.b.wait(0.5)
        r.check('une tache notee devient la proposition', importantes(a) == ['Ranger la cave'] and
                a.t(CARTE + 'h4') == 'Ta tâche importante du jour', a.t(CARTE))
        coche(a, 'Ranger la cave', 0.8)
        r.check('une seule suffit', jour(a) == (1, 1, 1, 1) and a.t(CARTE + 'h4') == 'Journée réussie' and
                annonces(a) == [LUNDI], [jour(a), a.t(CARTE)])

if partie(3):
    print('[Les jours passes]')
    PASSE = {'v': 1, 'd': {HIER: {'n': 2, 'f': 1, 'w': 0, 'ok': 1, 'i': {'h1': 0, 'h2': 1}, 'ts': 5},
                           '2027-01-02': {'n': 1, 'f': 1, 'w': 1, 'ok': 1, 'i': {'z': 1}, 'ts': 5}}}
    with planning(extra=met(jours=PASSE)) as a:
        a.clic(P + '[data-act="weekPrev"]')
        r.check('un jour reussi garde son etoile', etoile(a, '2027-01-02') and not etoile(a, HIER))
        a.clic(P + '[data-act="pick"][data-k="2027-01-02"]', 0.5)
        r.check('... et le dit', a.t(P + '.dj-bilan') == 'Journée réussie', a.t(P + '.dj-bilan'))
        a.clic(P + '[data-act="pick"][data-k="%s"]' % HIER, 0.5)
        r.check('un jour manque dit ou il en est', a.t(P + '.dj-bilan') == '1 importante faite sur 2', a.t(P + '.dj-bilan'))
        r.check('pas de deuxieme compteur a cote', not has(a.b, P + '.pl-ring'))
        a.clic(P + '.pl-todo .pl-task:not(.is-done) .pl-chk', 0.6)
        r.check('coche apres coup : il est reussi aussi', jour(a, HIER) == (1, 2, 2, 1) and etoile(a, HIER) and
                a.t(P + '.dj-bilan') == 'Journée réussie', [jour(a, HIER), a.t(P + '.dj-bilan')])
        r.check('... sans fete : elle est pour aujourd\'hui', annonces(a) == [], annonces(a))
        r.check('aujourd\'hui n\'a pas change', jour(a) is None, jour(a))

    print('[Sans rien choisir]')
    un = donnees(agenda={LUNDI: [tache(done=True), tache('tk3', 'Dentiste', cat='hobby', start=mn('19:00'),
                                                         end=mn('19:30'), done=True)]}, exams=[], blocs={})
    with planning(un, h=20, m=30) as a:
        a.clic(P + '.pl-todo .pl-task .pl-chk' if has(a.b, P + '.pl-todo .pl-task .pl-chk') else CARTE + '.pl-chk')
        r.check('tout decoche : pas reussie', not etoile(a), jour(a))
        a.b.ev("document.querySelector('#plan-view .dj-hero .pl-chk, #plan-view .pl-todo .pl-chk').click();true")
        a.b.wait(0.8)
        r.check('tout ce qui etait prevu est fait : reussie quand meme', (jour(a) or (0, 0, 0, 0))[3] == 1 and etoile(a),
                [jour(a), a.t(P + '.dj-hero')])

    print('[La vue Liste]')
    LISTE = {'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {LUNDI: [
        tache(), tache('a2', 'Exposé', cat='prod'), tache('a3', 'Lire 10 pages', cat='hobby'),
        tache('a4', 'Appeler le club', cat='task')]}}
    with planning(LISTE) as a:
        r.check('sans etoile : l\'app peut choisir', a.t(P + '.pl-lhint button') == 'Choisir pour moi', a.t(P + '.pl-lhint'))
        a.clic(P + '.pl-lhint button', 0.5)
        r.check('les trois plus utiles passent en haut', a.tous(P + '.pl-ltop .pl-task-t') == [
            'DM de maths', 'Exposé', 'Appeler le club'] and '0/3' in a.t(P + '.pl-ltop'), a.t(P + '.pl-ltop'))
        r.check('le but est ecrit', a.t(P + '.pl-ltop .dj-but') == 'Fais-les, et ta journée est réussie.' and
                jour(a) == (1, 3, 0, 0), [a.t(P + '.pl-ltop .dj-but'), jour(a)])
        for i in range(3):
            a.clic(P + '.pl-ltop .pl-task:not(.is-done) .pl-chk', 0.9)
        r.check('faites : journee reussie, le reste est du bonus', jour(a) == (1, 3, 3, 1) and a.t(
            P + '.pl-ltop .dj-but') == 'Journée réussie. Le reste est du bonus.' and '3/3' in a.t(P + '.pl-ltop') and
                annonces(a) == [LUNDI], [jour(a), a.t(P + '.pl-ltop')])
        r.check('« Tout est fait » attend la derniere', not has(a.b, P + '.pl-lwin'))
        a.clic(P + '.pl-ltoday .pl-chk[aria-pressed="false"]', 0.9)
        r.check('... puis le dit', 'Journée réussie, tout est fait.' in a.t(P + '.pl-lwin'), a.t(P + '.pl-lwin'))
        a.b.shot('v1160-5-liste')

    print('[L\'accueil]')
    with planning(vue='home') as a:
        r.check('rien de choisi : le programme, comme avant', 'validés' in a.t('.hm-now-pr'), a.t('.hm-now-pr'))
        a.va('plan')
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        a.va('home')
        r.check('les importantes du jour', a.t('.hm-now-pr') == '0/3 importantes faites', a.t('.hm-now-pr'))
        a.va('plan')
        for x in ('DM de maths', VOCAB, PHILO):
            coche(a, x)
        a.va('home')
        r.check('puis « Journée réussie »', a.t('.hm-now-pr') == 'Journée réussie', a.t('.hm-now-pr'))

if partie(4):
    print('[Le bouton « Plus »]')
    with planning() as a:
        ouvert = "!document.querySelector('#plan-view .dj-menu').hidden"
        r.check('range, mais la', not a.b.ev(ouvert) and a.t(P + '.dj-more') == 'Plus')
        a.clic(P + '.dj-more')
        r.check('il montre les trois', a.b.ev(ouvert) and a.tous(P + '.dj-menu button') == [
            'Rappels', 'Exporter ma journée', 'Régler ma semaine'] and a.b.ev(
            "document.querySelector('#plan-view .dj-more').getAttribute('aria-expanded')") == 'true', a.tous(P + '.dj-menu button'))
        a.b.shot('v1160-6-plus')
        a.b.call('Input.dispatchKeyEvent', {'type': 'keyDown', 'key': 'Escape', 'code': 'Escape', 'windowsVirtualKeyCode': 27})
        a.b.wait(0.2)
        r.check('Echap le ferme, et rend la main au bouton', not a.b.ev(ouvert) and
                a.b.ev("document.activeElement.classList.contains('dj-more')"))
        a.clic(P + '.dj-more')
        a.clic(P + '.pl-day-head h3')
        r.check('un clic ailleurs aussi', not a.b.ev(ouvert))
        a.clic(P + '.dj-more')
        a.clic(P + '.dj-menu [data-act="remind"]', 0.5)
        r.check('« Rappels » ouvre les rappels, le menu se ferme', has(a.b, 'dialog[open]') and not a.b.ev(ouvert),
                a.t('dialog[open]')[:60])
        a.b.ev("document.querySelector('dialog[open]').close();true")
        for v, nom in (('week', 'Semaine'), ('month', 'Mois')):
            a.clic(P + '[data-act="view"][data-v="%s"]' % v, 0.5)
            r.check('vue %s : les trois aussi, et deux gros boutons seulement' % nom,
                    len(a.tous(P + '.dj-menu button')) == 3 and a.tous(P + '.pl-tools button') == [
                        'Ajouter une tâche', 'J\'ai un contrôle'], a.tous(P + '.pl-tools button'))

    print('[Chaque tache pas faite peut se lancer]')
    with planning() as a:
        for quand in ('proposees', 'choisies'):
            sans = a.b.ev("""(function(){
              var P=document.querySelector('#plan-view'), T={};
              P.querySelectorAll('.pl-focus[data-act="focus"]').forEach(function(b){T[b.dataset.title]=1});
              return [].slice.call(P.querySelectorAll('.pl-task:not(.is-done) .pl-task-t, .dj-imp li:not(.is-done) b'))
                .map(function(e){return e.innerText}).filter(function(x){return !T[x]})})()""")
            r.check('%s : un bouton Focus pour chacune' % quand, not sans, sans)
            if quand == 'proposees':
                a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        r.check('le grand bouton est le seul en couleur', a.b.ev(
            "document.querySelectorAll('#plan-view .pl-focus:not(.dj-go)').length") == 1)

    print('[PC portable, telephone]')
    with planning(w=1366, h=16) as a:
        for hh in (670, 740):
            a.b.call('Emulation.setDeviceMetricsOverride', {'width': 1366, 'height': hh, 'deviceScaleFactor': 1, 'mobile': False})
            a.b.wait(0.4)
            bas = a.b.ev("Math.round(document.querySelector('#plan-view .dj-hero').getBoundingClientRect().bottom)")
            r.check('1366 x %d : maintenant et les importantes tiennent sans defiler' % hh, bas < hh - 60, bas)
    LARGE = """(function(){
      var W=innerWidth, o=[];
      document.querySelectorAll('#plan-view *').forEach(function(e){
        var q=e.getBoundingClientRect();
        if(!q.width||e.closest('.pl-exbar')||e.closest('[hidden]')||e.closest('svg'))return;
        if(q.right>W+1||q.left<-1)o.push(e.className||e.tagName);});
      return {page:document.documentElement.scrollWidth<=W, sort:o.slice(0,5)}})()"""
    TOUCHE = """(function(){
      return [].slice.call(document.querySelectorAll(%s)).filter(function(e){return e.getClientRects().length}).map(function(e){
        var q=e.getBoundingClientRect(), s=getComputedStyle(e,'::after'), p=s.content!=='none'&&s.position==='absolute'?
          [-parseFloat(s.left)-parseFloat(s.right),-parseFloat(s.top)-parseFloat(s.bottom)]:[0,0];
        return [(e.className+'').split(' ').slice(0,2).join('.'),Math.round(q.width+p[0]),Math.round(q.height+p[1])]
      }).filter(function(x){return x[1]<43.5||x[2]<43.5})})()"""
    for taille in ((360, 740), (375, 667), (390, 844)):
        with planning(tel=taille, lang='en' if taille[0] == 360 else 'fr') as a:
            o = a.b.ev(LARGE)
            r.check('%d px : rien ne depasse' % taille[0], o['page'] and not o['sort'], o)
            petits = a.b.ev(TOUCHE % J('#plan-view .dj-jour button, #plan-view .dj-more, #plan-view .pl-now button, '
                                       '#plan-view .dj-tom'))
            r.check('... et tout se touche au doigt (44 px)', not petits, petits)
            a.clic(CARTE + '[data-act="jrOui"]', 0.5)
            o = a.b.ev(LARGE)
            r.check('... apres le choix aussi', o['page'] and not o['sort'], o)
            petits = a.b.ev(TOUCHE % J('#plan-view .dj-jour button'))
            r.check('... (44 px)', not petits, petits)
            a.clic(CARTE + '[data-act="jrChoix"]', 0.6)
            o = """(function(){var d=document.querySelector('dialog[open]').getBoundingClientRect(),
              b=document.querySelector('dialog[open] [type=submit]').getBoundingClientRect();
              return d.left>=-1&&d.right<=innerWidth+1&&b.bottom<=innerHeight+1&&b.top>0})()"""
            r.check('... la fenetre de choix aussi, son bouton toujours visible', a.b.until(o, 3))
            a.b.shot('v1160-7-tel-%d' % taille[0])

    print('[En anglais]')
    with planning(lang='en') as a:
        r.check('la proposition', a.t(CARTE + 'h4') == 'Your top 3 today' and a.t(CARTE + '.dj-but') ==
                'Do them and you win the day.' and a.tous(CARTE + '.dj-acts button') == ['Sounds good', 'Change'] and
                a.t(P + '.dj-more') == 'More', a.t(CARTE))
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        r.check('le choix', a.t(CARTE + 'h4') == '3 to do to win the day', a.t(CARTE))
        for i in range(3):
            a.clic(CARTE + 'li:not(.is-done) .pl-chk', 0.4)
        r.check('« You won the day »', a.t(CARTE + 'h4') == 'You won the day', a.t(CARTE))
        reste = a.b.ev("document.querySelector('#plan-view').innerText.match(/[^\\n]*(journée|réussi|importante|faite|"
                       "Maintenant|Ensuite|Demain)[^\\n]*/i)")
        r.check('plus un mot de francais', not reste, reste)

    print('[Mode Performance]')
    with planning(extra="localStorage.setItem('justdo-perf','true');") as a:
        a.clic(CARTE + '[data-act="jrOui"]', 0.4)
        a.clic(CARTE + 'li .pl-chk', 0.05)
        if a.b.ev("document.documentElement.classList.contains('perf-mode')"):
            bouge = a.b.ev("[...document.querySelectorAll('#plan-view *')].filter(e=>getComputedStyle(e).animationName!=="
                           "'none').map(e=>e.className).slice(0,5)")
            r.check('rien ne bouge', not bouge, bouge)
        else:
            r.check('Mode Performance actif', False, a.b.ev("document.documentElement.className"))

if partie(5):
    print('[Deux appareils]')
    with planning() as a:
        M = 'window.JustDoJours.merge(%s,%s)'
        j1 = {'v': 1, 'd': {LUNDI: {'n': 3, 'f': 1, 'w': 0, 'ok': 1, 'i': {'a': 1}, 'ts': 10},
                            HIER: {'n': 1, 'f': 1, 'w': 1, 'ts': 7}}}
        j2 = {'v': 1, 'd': {LUNDI: {'n': 3, 'f': 3, 'w': 1, 'ok': 1, 'i': {'a': 1}, 'ts': 20},
                            '2027-01-01': {'n': 2, 'f': 2, 'w': 1, 'ts': 3}}}
        x, y = a.b.ev(M % (J(j1), J(j2))), a.b.ev(M % (J(j2), J(j1)))
        r.check('jour par jour, le dernier changement gagne', x['d'][LUNDI]['w'] == 1 and sorted(x['d']) == [
            '2027-01-01', HIER, LUNDI], x)
        r.check('... dans un sens comme dans l\'autre', x == y, [x, y])
        e1 = {'v': 1, 'd': {LUNDI: {'n': 2, 'f': 1, 'w': 0, 'ts': 9}}}
        e2 = {'v': 1, 'd': {LUNDI: {'n': 2, 'f': 2, 'w': 1, 'ts': 9}}}
        r.check('a la meme heure aussi', a.b.ev(M % (J(e1), J(e2))) == a.b.ev(M % (J(e2), J(e1))))
        vieux = {'v': 1, 'd': {'2025-06-01': {'n': 1, 'f': 1, 'w': 1, 'ts': 1}, 'n\'importe quoi': {'w': 1},
                               '2026-09-01': {'n': 1, 'f': 1, 'w': 1, 'i': {'a': 1}, 'ts': 1}, '2026-12-30': 'casse'}}
        x = a.b.ev(M % (J(vieux), 'null'))
        r.check('trop vieux ou illisible : laisse de cote, sans erreur', x['d'] == {
            '2026-09-01': {'n': 1, 'f': 1, 'w': 1, 'ts': 1}}, x)
        r.check('une cle abimee ne casse rien', a.b.ev(
            "(localStorage.setItem('justdo-jours','{oups'),window.JustDoJours.tous())") == {} and a.b.ev(
            "(localStorage.removeItem('justdo-jours'),window.JustDoJours.lire('2027-01-04'))") is None)

        print('[Une synchro ne reecrit rien pour rien]')
        # deux appareils ouverts : si chacun corrigeait l'autre, ils
        # s'echangeraient leurs versions sans fin
        a.clic(CARTE + '[data-act="jrOui"]', 0.5)
        coche(a, 'DM de maths')
        avant = a.lit('jours')
        for i in range(3):
            a.b.ev('planReload();true')
            a.b.wait(0.2)
        r.check('rien n\'a change : rien n\'est ecrit', a.lit('jours') == avant, [avant, a.lit('jours')])
        p = a.lit('discipline-plan')
        for x in p['agenda'][LUNDI]:
            x['done'] = True
        a.ecrit(discipline_plan=p)
        a.b.ev('planReload();true')
        a.b.wait(0.6)
        r.check('tout fait sur un appareil pas encore a jour : la journee est reussie ici aussi',
                jour(a) == (1, 3, 3, 1) and has(a.b, P + '.dj-jour.is-win'), jour(a))
        r.check('... sans fete, rien n\'a ete coche ici', annonces(a) == [], annonces(a))
        a.ecrit(jours={'v': 1, 'd': {LUNDI: {'n': 4, 'f': 4, 'w': 1, 'ts': 9e12}}})
        avant = a.lit('jours')
        a.b.ev('planReload();true')
        a.b.wait(0.4)
        r.check('« tout est fait », dit par l\'autre : on le croit', a.lit('jours') == avant, a.lit('jours'))

    print('[Deux fenetres du meme appareil]')
    with planning() as a:
        b2 = a.fenetre()
        b2.goto(a.url)
        b2.until("!!document.getElementById('rk-chip') && !document.getElementById('boot')", 15)
        b2.ev("setView('plan');true")
        b2.wait(0.5)
        a.b.call('Page.bringToFront')
        a.clic(CARTE + '[data-act="jrOui"]', 0.6)
        r.check('le choix fait dans l\'une se voit dans l\'autre', b2.until(
            "(document.querySelector('#plan-view .dj-ring b')||{}).innerText==='0/3'", 4))
        b2.call('Page.bringToFront')
        b2.ev("document.querySelector('#plan-view .pl-todo .pl-task:not(.is-done) .pl-chk').click();true")
        b2.wait(0.5)
        ag = agenda(a)
        r.check('cocher dans la deuxieme n\'efface rien de la premiere', ag['Lire 10 pages']['done'] and
                VOCAB in ag and PHILO in ag and jour(a) == (1, 3, 0, 0), [sorted(ag), jour(a)])
        # une saisie ouverte dans la deuxieme : elle se finit, puis la page suit
        b2.ev("document.querySelector('#plan-view .dj-imp-m').click();true")
        b2.wait(0.4)
        a.b.call('Page.bringToFront')
        coche(a, 'DM de maths')
        r.check('une fenetre de saisie ouverte n\'est pas fermee', has(b2, 'dialog[open]'))
        b2.call('Page.bringToFront')   # Chrome attend d'afficher la page pour dire qu'une fenetre est fermee
        b2.ev("document.querySelector('dialog[open]').close();true")
        r.check('... la page suit quand elle se ferme', b2.until(
            "(document.querySelector('#plan-view .dj-ring b')||{}).innerText==='1/3'", 4))
        errs.extend(b2.errors)

    print('[Un Pomodoro jusqu\'au bout]')
    with planning(donnees(agenda={}, exams=[])) as a:
        a.clic(P + '.pl-now .pl-focus', 0.8)
        nom = a.b.ev('window.JustDoPomo.get().subj')
        ok = jour(a)
        r.check('lance depuis le planning : le choix du jour est fait', nom == 'Physique-Chimie' and ok == (1, 2, 0, 0),
                [nom, ok])
        for i in range(3):
            a.va('pomo')
            if a.etat['mode'] != 'focus':
                a.clic('#p-skip')
            if not a.etat['run']:
                a.clic('#p-toggle')
            a.passe(a.etat['dur'] + 1)
            a.b.until("JSON.parse(localStorage.getItem('justdo-pomo-state')).mode!=='focus'", 20)
            a.b.wait(0.4)
        r.check('les pomodoros finis : le creneau se coche, et compte', jour(a) == (1, 2, 1, 0), jour(a))
    with planning() as a:
        a.va('pomo')
        a.b.ev("window.JustDoPlan.checkRef('%s|tk1');true" % LUNDI)
        r.check('tache cochee depuis la page Focus : elle compte, et le choix est fait', jour(a) == (1, 3, 1, 0), jour(a))


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
