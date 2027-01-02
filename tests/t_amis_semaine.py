# @parties-6
# La semaine entre amis (1.14.0) : un objectif commun compte en jours, pas en
# points, sur l'onglet Amis et sur l'accueil ; et le parcours de quelqu'un de
# nouveau, du lien d'un ami jusqu'a ses 5 premieres minutes. Depuis la 1.19.0,
# une etoile pour les journees reussies, que chacun peut ne pas montrer.
# Faux serveur (outils.MOCK_JS), prenoms inventes, rien ne part vers le vrai.
# Sauf indication, la page croit etre le jeudi 7 janvier 2027 a 15:00.
import sys
from cdp import Report
from outils import J, SB_URL, URL, click, fill, has, partie
from outils_appli import Appli, errs, lignes, met

r = Report()
CARTE = '#board-view .am-w '
SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}
LUN, MAR, MER, JEU, VEN, SAM, DIM = (1 << i for i in range(7))

# Partage du telephone note au lieu d'etre ouvert ; sans partage (beaucoup de
# PC), c'est le presse-papiers qui sert.
PARTAGE = """Object.defineProperty(navigator,'share',{configurable:true,
  value:function(d){window.__share=d;return Promise.resolve();}});"""
REFUS = """Object.defineProperty(navigator,'share',{configurable:true,value:function(){
  return Promise.reject(new DOMException('non',window.__ferme?'AbortError':'NotAllowedError'));}});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
  writeText:function(t){window.__clip=t;return Promise.resolve();}}});"""
COPIE = """Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
  writeText:function(t){window.__clip=t;return Promise.resolve();}}});"""


def ami(cle, nom, **k):
    return dict({'user_id': 'u-' + cle, 'pseudo': nom, 'rank_id': 1, 'points': 500,
                 'streak': 1, 'updated_at': '2027-01-07T12:00:00Z'}, **k)


LINA, MAX = ami('lina', 'Lina', points=1800), ami('max', 'Max')


def jours(*n):
    """Mes jours de janvier 2027 ou j'ai note une habitude."""
    return {'prod': {'2027-01-%02d' % x: {'value': 1} for x in n}, 'sleep': {}, 'gym': {}}


def appli(amis=(LINA,), semaine=None, faits=(), jour=7, compte=True, faux=None, vue='board', plus='', **k):
    """semaine : ce que le serveur sait des amis, { 'u-lina': {'days': ...} }."""
    ex = met(data=jours(*faits), **({'auth_session': SESSION} if compte else {}))
    ex += ("localStorage.setItem('justdo-lb-tab','friends');localStorage.setItem('__friends',%s);"
           "localStorage.setItem('__weeks',%s);%s" % (J(J(list(amis))), J(J(semaine or {})), plus))
    if faux:
        ex += "localStorage.setItem('__sbmock',%s);" % J(J(faux))
    a = Appli(extra=ex, depart=(2027, 1, jour, 15, 0), **k)
    a.b.until("JSON.parse(sessionStorage.getItem('__sb')||'[]').some(x=>x.path.indexOf('fr_week')>0)", 5)
    a.b.wait(0.3)
    if vue:
        a.va(vue)
        a.b.wait(0.5)
    return a


def titre(a):
    return a.t(CARTE + '.am-n')


def grille(a, ou=CARTE):
    """Nom, puis un signe par jour : # fait, . rien, ? aujourd'hui, - a venir,
    x avant l'amitie ; puis le total."""
    signe = {'on': '#', 'off': '.', 'now': '?', 'next': '-', 'out': 'x'}
    return [(n, ''.join(signe[c] for c in d), t) for n, d, t in a.b.ev(
        "Array.from(document.querySelectorAll(%s)).map(x=>[x.querySelector('th').innerText,"
        "Array.from(x.querySelectorAll('.am-d')).map(d=>d.className.split(' ')[1]),"
        "x.querySelector('.am-s').innerText])" % J(ou + 'tbody tr'))]


def cinq_minutes(a):
    """Le vrai geste : « Faire 5 minutes maintenant », puis 5 minutes passent."""
    a.clic('[data-am="go5"]', 0.6)
    e = a.etat
    lance = (e.get('dur') == 300 and bool(e.get('run')), e)
    a.passe(301)
    a.b.until("(JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').minByDay||{})["
              "'2027-01-07']>=5", 6)
    a.b.wait(0.3)
    return lance


def fenetres(a):
    """Ce qui recouvre la page (invitation, premiers pas, compte...)."""
    return a.b.ev("Array.from(document.querySelectorAll('.voeu-ov,dialog[open]')).map(e=>e.id).join()")


if partie(1):
    print('[A trois, un jeudi]')
    with appli([LINA, MAX], {'u-lina': {'days': LUN | MAR | MER | JEU}, 'u-max': {'days': LUN | MER}},
               faits=(4, 5)) as a:
        r.check('les jours de chacun s\'additionnent, 5 par personne', titre(a) == '8 jours sur 15, à trois', titre(a))
        r.check('... la barre suit', a.b.ev("document.querySelector('.am-w .am-bar i').style.width") == '53%')
        r.check('toi d\'abord, puis les amis, jour par jour', grille(a) == [
            ('Toi', '##.?---', '2'), ('Lina', '####---', '4'), ('Max', '#.#?---', '2')], grille(a))
        r.check('le jour se lit aussi sans les couleurs', a.b.ev(
            "Array.from(document.querySelectorAll('.am-w tbody tr:first-child .am-d')).slice(1,5)"
            ".map(e=>e.getAttribute('aria-label')).join()") == 'fait,rien ce jour-là,pas encore fait,à venir')
        r.check('il reste 4 jours, et Lina a déjà fait le sien', a.t(CARTE + '.am-k small') == 'encore 4 jours' and
                a.t(CARTE + '.am-line') == 'Lina a déjà fait sa journée. À toi.', a.t(CARTE + '.am-line'))
        env = lignes(a.b, 'fr_week')
        r.check('le serveur ne recoit que la semaine et un oui / non par jour', env and
                env[-1] == {'p_start': '2027-01-04', 'p_days': LUN | MAR}, env)
        r.check('le classement reste en dessous, puis l\'invitation', a.b.ev(
            "(function(){var y=s=>document.querySelector('#board-view '+s).getBoundingClientRect().top;"
            "return y('.am-w')<y('.fr-list')&&y('.fr-list')<y('#fr-inv')})()"))
        a.va('home')
        r.check('l\'accueil le dit en une ligne', a.t('.am-home') ==
                'AVEC TES AMIS 8/15 jours Lina a déjà fait sa journée. À toi.', a.t('.am-home'))
        a.clic('.am-home', 0.6)
        r.check('... qui ouvre l\'onglet Amis', has(a.b, CARTE + '.am-t') and a.b.ev(
            "!document.querySelector('#board-view').classList.contains('hidden')"))

        print('[Mes 5 minutes comptent tout de suite]')
        avant = len(lignes(a.b, 'fr_week'))
        lance, e = cinq_minutes(a)
        r.check('« Faire 5 minutes maintenant » lance le minuteur', lance, e)
        a.va('board')
        r.check('mon jeudi est gagné, sans attendre le serveur', titre(a) == '9 jours sur 15, à trois' and
                grille(a)[0] == ('Toi', '##.#---', '3'), (titre(a), grille(a)[:1]))
        r.check('la phrase change, le bouton des 5 minutes s\'en va',
                a.t(CARTE + '.am-line') == 'Ta journée est faite. Il vous manque 6 jours d\'ici dimanche.' and
                a.tous(CARTE + '.am-acts button') == ['Motiver mes amis'],
                (a.t(CARTE + '.am-line'), a.tous(CARTE + '.am-acts button')))
        a.b.until("JSON.parse(sessionStorage.getItem('__sb')).filter(x=>x.path.indexOf('fr_week')>0).length>%d" % avant, 8)
        env = lignes(a.b, 'fr_week')
        r.check('le serveur l\'apprend peu après', len(env) == avant + 1 and env[-1]['p_days'] == LUN | MAR | JEU, env)

    print('[Ce que l\'on sait d\'ailleurs]')
    with appli([LINA], {'u-lina': {'days': 127}, 'moi': MER}, faits=(4,)) as a:
        r.check('un jour fait sur mon autre appareil compte aussi', grille(a)[0] == ('Toi', '#.#?---', '2'), grille(a))
        r.check('un jour à venir ne compte jamais', grille(a)[1] == ('Lina', '####---', '4'), grille(a))

if partie(2):
    print('[Première semaine ensemble]')
    with appli([LINA], {'u-lina': {'days': 127, 'since': '2027-01-07T08:00:00Z'}}, faits=(4, 5)) as a:
        r.check('elle commence le jour de l\'amitié, objectif plus petit',
                titre(a) == '1 jour sur 8, à deux, à partir d\'aujourd\'hui', titre(a))
        r.check('... les jours d\'avant ne comptent pour personne', grille(a) ==
                [('Toi', 'xxx?---', '0'), ('Lina', 'xxx#---', '1')], grille(a))
        r.check('... et c\'est expliqué', 'La semaine était déjà commencée' in a.t(CARTE + '.am-rule'))
    with appli([LINA, MAX], {'u-lina': {'days': 15}, 'u-max': {'days': 127, 'since': '2027-01-06T20:00:00Z'}},
               faits=(4, 5, 6, 7)) as a:
        r.check('un nouvel ami en cours de semaine : sa part est plus petite, pas la mienne',
                titre(a) == '10 jours sur 15, à trois' and grille(a)[2] == ('Max', 'xx##---', '2'), (titre(a), grille(a)))

    print('[Un ami qui ne vient plus]')
    loin = {'since': '2026-11-01T10:00:00Z'}
    with appli([LINA, ami('max', 'Max', updated_at='2026-12-20T10:00:00Z')], {'u-lina': {'days': 7}, 'u-max': loin},
               faits=(4,)) as a:
        r.check('pas vu depuis plus d\'une semaine : il ne rend pas l\'objectif impossible',
                titre(a) == '4 jours sur 10, à deux' and len(grille(a)) == 2, (titre(a), grille(a)))
        r.check('... mais il reste dans le classement', 'Max' in ' '.join(a.tous('#board-view .fr-list .lb-name')))
    with appli([ami('max', 'Max', updated_at='2026-12-20T10:00:00Z')], {'u-max': loin}, faits=(4,)) as a:
        r.check('plus personne : juste de quoi les relancer', not has(a.b, CARTE + '.am-t') and
                'Un petit mot peut tout relancer' in a.t(CARTE) and a.tous(CARTE + 'button') == ['Motiver mes amis'], a.t(CARTE))
        a.va('home')
        r.check('... et rien sur l\'accueil', not has(a.b, '.am-home'))

    print('[Un ami pas encore à jour]')
    with appli([ami('lina', 'Lina', streak=3, updated_at='2027-01-07T09:00:00Z')], {}, faits=(4,)) as a:
        r.check('sa série dit les jours déjà sûrs, sans rien inventer pour aujourd\'hui',
                grille(a)[1] == ('Lina', '.##?---', '2'), grille(a))

    print('[La semaine d\'avant ne déborde pas]')
    with appli([LINA], {'u-lina': {'days': 31, 'week': '2027-01-04'}}, faits=(4, 5, 6, 7, 8, 11), jour=11) as a:
        r.check('lundi : on repart de zéro, chacun', titre(a) == '1 jour sur 10, à deux' and
                grille(a) == [('Toi', '#------', '1'), ('Lina', '?------', '0')], (titre(a), grille(a)))
    with appli([LINA], {'u-lina': {'days': 63, 'week': '2027-01-04'}}, faits=(4, 5), jour=10) as a:
        r.check('dimanche : « dernier jour »', a.t(CARTE + '.am-k small') == 'dernier jour' and
                titre(a) == '8 jours sur 10, à deux', titre(a))
        r.check('... un seul jour de moi ne suffirait plus, mais Lina n\'a pas fini',
                a.t(CARTE + '.am-line') == 'Personne n\'a encore commencé aujourd\'hui. Lance le mouvement.', a.t(CARTE + '.am-line'))
        a.passe(9 * 3600 + 60)
        a.va('home')
        a.va('board')
        r.check('minuit passe, appli ouverte : nouvelle semaine', titre(a) == '0 jour sur 10, à deux', titre(a))

if partie(3):
    print('[Objectif atteint]')
    with appli([LINA], {'u-lina': {'days': 31}}, faits=(4, 5, 6, 7, 8), jour=8, vue='home') as a:
        r.check('sur l\'accueil : un message, une fois', a.message('ensemble') ==
                'Objectif de la semaine atteint, ensemble : 10 jours ! Voir', a.message('ensemble'))
        a.clic('.jd-toast button', 0.7)
        r.check('« Voir » ouvre la semaine', titre(a) == '10 jours sur 10, à deux', titre(a))
        r.check('... et le bouton félicite', a.t(CARTE + '.am-line') ==
                'Objectif atteint, ensemble ! Chaque jour de plus, c\'est du bonus.' and
                a.tous(CARTE + '.am-acts button') == ['Féliciter mes amis'])
        a.recharge()
        a.b.ev("window.__n=0;var j=window.jdToast;window.jdToast=function(){window.__n++;return j.apply(this,arguments)};true")
        a.b.ev("JustDoAmis.sync(true).then(()=>{document.dispatchEvent(new CustomEvent('justdo:action'))});true")
        a.b.wait(6)
        r.check('jamais deux fois dans la semaine', a.b.ev('window.__n') == 0, a.b.ev('window.__n'))

    with appli([LINA], {'u-lina': {'days': 31}}, faits=(4, 5, 6, 7), jour=8, vue='home', faux={'weekms': 2500}) as a:
        a.b.wait(3)
        a.b.ev("window.__n=0;var j=window.jdToast;window.jdToast=function(m){if(/ensemble/.test(m))window.__n++;"
               "return j.apply(this,arguments)};JustDoAmis.sync(true);true")
        a.b.wait(0.5)
        a.b.ev("(function(){var d=JSON.parse(localStorage.getItem('justdo-data'));d.prod['2027-01-08']={value:1};"
               "localStorage.setItem('justdo-data',JSON.stringify(d));JustDoSerie.get();"
               "document.dispatchEvent(new CustomEvent('justdo:action'))})();true")
        a.b.wait(12)
        r.check('gagné pendant un échange avec le serveur : fêté une seule fois', a.b.ev('window.__n') == 1,
                a.b.ev('window.__n'))

    with appli([LINA], {'u-lina': {'days': 127}}, faits=(4, 5, 6, 7, 8, 9, 10), jour=10) as a:
        r.check('semaine parfaite', titre(a) == '14 jours sur 10, à deux' and
                a.t(CARTE + '.am-line') == 'Semaine parfaite : pas un seul jour manqué.' and
                a.b.ev("document.querySelector('.am-w .am-bar i').style.width") == '100%', titre(a))
    with appli([LINA], {'u-lina': {'days': LUN}}, faits=(9,), jour=9) as a:
        r.check('objectif hors de portée : dit sans reproche', a.t(CARTE + '.am-line').startswith(
            'L\'objectif n\'est plus possible cette semaine, mais chaque jour compte encore'), a.t(CARTE + '.am-line'))

    print('[Serveur sans la nouvelle fonction]')
    with appli([LINA], {'u-lina': {'days': 15}}, faits=(4,), faux={'week': 'off'}) as a:
        r.check('pas d\'objectif, mais le classement marche comme avant', not has(a.b, CARTE) and
                'Lina' in ' '.join(a.tous('#board-view .fr-list .lb-name')))
        a.va('home')
        r.check('... rien non plus sur l\'accueil', not has(a.b, '.am-home'))
        n = len(lignes(a.b, 'fr_week'))
        a.passe(3 * 3600)
        a.b.ev("document.dispatchEvent(new CustomEvent('justdo:action'));true")
        a.b.wait(4.6)
        r.check('... et on ne le redemande pas à chaque action', len(lignes(a.b, 'fr_week')) == n, n)

    print('[Sans compte, sans ami]')
    with appli([], compte=False) as a:
        r.check('sans compte : l\'idée en image, et un seul bouton', grille(a, '#board-view .am-demo ') ==
                [('Ton ami', '####---', '4'), ('Toi', '#.#?---', '2')] and 'objectif' in a.t('#board-view .fr-pitch') and
                a.tous('#board-view .lb-fr > button') == ['Créer un compte ou me connecter'], a.t('#board-view .lb-fr'))
        r.check('... aucun envoi au serveur', not lignes(a.b, 'fr_week'))
    with appli([]) as a:
        r.check('sans ami : ce qui se passera, puis le code à envoyer', 'objectif à deux' in a.t('#board-view .fr-pitch') and
                has(a.b, '#board-view .am-demo') and has(a.b, '#board-view [data-lb="share"]') and not has(a.b, CARTE),
                a.t('#board-view .lb-fr'))
        r.check('... et pas de bouton « + Inviter » en double', not has(a.b, '#board-view [data-lb="invite"]'))

if partie(4):
    NEUF = "['justdo-depart','justdo-voeu-later','justdo-lb-tab','justdo-data'%s].forEach(k=>localStorage.removeItem(k));"

    def inconnu(lien=True, langue=True, **k):
        """Quelqu'un qui n'a jamais ouvert l'appli, par le lien d'un ami."""
        k.setdefault('tel', True)
        return Appli(extra=NEUF % ('' if langue else ",'justdo-lang'"), depart=(2027, 1, 7, 15, 0),
                     url=URL + ('?ami=lna2-rt7k' if lien else ''), **k)

    def compte(a, mode='signup'):
        if mode == 'login':
            click(a.b, '#acc-dlg [data-mode="login"]') or a.b.ev(
                "[...document.querySelectorAll('#acc-dlg button')].find(x=>x.innerText.trim()==='Se connecter').click();true")
            a.b.wait(0.3)
        else:
            fill(a.b, '#acc-pseudo', 'Nora')
        fill(a.b, '#acc-email', 'nora@example.invalid')
        fill(a.b, '#acc-pass', 'essai-123')
        a.clic('#acc-submit', 0.3)
        a.b.until("!!document.querySelector('#board-view .am-w .am-t')", 15)
        a.b.wait(0.4)

    print('[Quelqu\'un de nouveau ouvre le lien d\'un ami]')
    with inconnu(langue=False) as a:
        a.b.ev("[...document.querySelectorAll('#lang-screen button')].find(e=>/Français/.test(e.innerText)).click();true")
        a.b.until("!!document.querySelector('#am-ov.show')", 8)
        a.b.wait(0.5)
        r.check('la première chose qu\'il voit : son ami l\'attend', fenetres(a) == 'am-ov' and
                'Un ami t\'attend sur Just do' in a.t('#am-ov') and 'objectif à deux' in a.t('#am-ov'), a.t('#am-ov'))
        r.check('... et ce que ça coûte : rien, un compte', 'Gratuit et sans publicité' in a.t('#am-ov'))
        r.check('le bouton principal en haut, en entier, sous le pouce', a.b.ev(
            "(function(){var g=document.querySelector('#am-ov [data-go]').getBoundingClientRect(),"
            "n=document.querySelector('#am-ov [data-no]').getBoundingClientRect();"
            "return g.top<n.top&&g.height>=44&&g.height<60&&g.width>250&&n.bottom<innerHeight&&"
            "document.documentElement.scrollWidth<=innerWidth})()"))
        a.b.shot('v1140-20-invitation')
        a.clic('#am-ov [data-go]', 0.6)
        r.check('« Rejoindre mon ami » ouvre la création du compte', has(a.b, '#acc-dlg[open] #acc-pseudo'))
        r.check('... sans parler de Premium', 'Premium' not in a.t('#acc-dlg') and 'Gratuit' in a.t('#acc-dlg'), a.t('#acc-dlg')[:200])
        compte(a)
        r.check('compte créé : Lina est ajoutée sans rien retaper', grille(a) ==
                [('Toi', 'xxx?---', '0'), ('Lina', 'xxx?---', '0')], grille(a))
        r.check('... avec l\'objectif de la fin de semaine', titre(a) == '0 jour sur 8, à deux, à partir d\'aujourd\'hui', titre(a))
        r.check('... et un message le dit', 'Lina est maintenant dans tes amis.' in a.message('Lina'), a.message('Lina'))
        a.b.wait(4)
        r.check('rien ne vient recouvrir l\'objectif', fenetres(a) == '', fenetres(a))
        r.check('l\'invitation est rangée', a.b.ev("localStorage.getItem('justdo-ami-pending')||localStorage.getItem('justdo-ami-oui')") is None)
        a.b.shot('v1140-21-ami-ajoute')
        lance, e = cinq_minutes(a)
        a.va('board')
        r.check('ses 5 premières minutes : le premier jour du groupe', lance and
                titre(a) == '1 jour sur 8, à deux, à partir d\'aujourd\'hui', (e, titre(a)))
        a.recharge()
        a.b.until("!!document.querySelector('#dp-ov.show')", 8)
        r.check('« Simple ou complet ? » attend le lancement suivant', fenetres(a) == 'dp-ov' and
                'Comment veux-tu commencer ?' in a.t('#dp-ov'), fenetres(a))
        a.clic('[data-mode="peu"]', 0.9)
        r.check('« Simple » : sa page, avec son ami, et rien par-dessus', fenetres(a) == '' and
                grille(a, '#home-view .am-w ')[0] == ('Toi', 'xxx#---', '1') and not has(a.b, '#home-view .am-rule'),
                (fenetres(a), grille(a, '#home-view .am-w ')))
        a.recharge()
        a.b.wait(2)
        r.check('... et on ne le redemande pas', fenetres(a) == '' and has(a.b, '#home-view .mn'), fenetres(a))

    print('[« Découvrir d\'abord »]')
    with inconnu() as a:
        a.b.until("!!document.querySelector('#am-ov.show')", 8)
        a.clic('#am-ov [data-no]', 0.9)
        r.check('simple ou complet ?', fenetres(a) == 'dp-ov' and a.tous('.mn-choix b') == ['Simple', 'Complet'], fenetres(a))
        a.clic('[data-mode="tout"]', 0.9)
        r.check('« Complet » : les trois premiers pas suivent, comme d\'habitude', fenetres(a) == 'voeu-ov' and
                'ÉTAPE 1 SUR 3' in a.t('#voeu-ov').upper(), a.t('#voeu-ov')[:60])
        a.clic('#voeu-ov [data-later]', 1)
        a.clic('#dp-ov [data-skip]', 0.8)
        a.b.ev("homeShow();true")
        a.b.wait(0.3)
        r.check('l\'accueil rappelle l\'invitation', 'Ton ami t\'attend' in a.t('.am-inv') and
                a.tous('.am-inv button') == ['Pas maintenant', 'Rejoindre'], a.t('.am-inv'))
        a.clic('.am-inv [data-am="join"]', 0.5)
        r.check('« Rejoindre » ouvre le compte', has(a.b, '#acc-dlg[open]'))
        a.b.ev("document.querySelector('#acc-dlg').close();true")
        a.b.wait(0.4)
        r.check('fermé sans compte : pas de premiers pas une deuxième fois, l\'invitation reste',
                fenetres(a) == '' and has(a.b, '.am-inv'), fenetres(a))
        a.clic('.am-inv [data-am="hide"]', 0.4)
        r.check('« Pas maintenant » la retire', not has(a.b, '.am-inv'))
        a.recharge()
        a.b.wait(0.6)
        r.check('... pour de bon', not has(a.b, '.am-inv'))
        r.check('... mais le code n\'est pas perdu', a.b.ev("localStorage.getItem('justdo-ami-pending')") == 'LNA2RT7K')

    print('[Invitation fermée au clavier, compte refusé]')
    with inconnu(tel=False) as a:
        a.b.until("!!document.querySelector('#am-ov.show')", 8)
        r.check('le clavier part du bouton principal', a.b.ev("document.activeElement.hasAttribute('data-go')"))
        tour = []
        for i in range(3):
            a.b.key('Tab', vk=9)
            tour.append(a.b.ev("document.activeElement.innerText"))
        r.check('... et reste dans la fenêtre', tour == ['Découvrir d\'abord', 'Rejoindre mon ami', 'Découvrir d\'abord'], tour)
        a.b.key('f', vk=70)
        a.b.wait(0.4)
        r.check('... les raccourcis ne bougent pas la page derrière', a.b.ev(
            "!document.querySelector('#home-view').classList.contains('hidden')"))
        a.b.key('Escape', vk=27)
        a.b.wait(0.9)
        r.check('Échap : on découvre d\'abord', fenetres(a) == 'dp-ov', fenetres(a))
    with inconnu(tel=False) as a:
        a.b.until("!!document.querySelector('#am-ov.show')", 8)
        a.clic('#am-ov [data-go]', 0.6)
        a.b.ev("document.querySelector('#acc-dlg').close();true")
        a.b.wait(1)
        r.check('compte fermé tout de suite : les premiers pas prennent la suite', fenetres(a) == 'dp-ov', fenetres(a))

    print('[Lien ouvert par quelqu\'un qui a déjà l\'appli]')
    with appli([], faits=(4, 5)) as a:
        a.b.goto(URL + '?ami=LNA2RT7K')
        a.b.until("!!document.querySelector('#board-view [data-lb=\"inv-ok\"]')", 10)
        r.check('connecté : on lui demande avant d\'ajouter', has(a.b, '[data-lb="inv-ok"]') and not lignes(a.b, 'fr_add'))
        a.b.wait(3)
        r.check('... sans autre fenêtre par-dessus', fenetres(a) == '', fenetres(a))
        a.va('home')
        r.check('sur l\'accueil, tant qu\'il n\'a pas répondu', 'pas encore acceptée' in a.t('.am-inv') and
                a.tous('.am-inv button') == ['Pas maintenant', 'Voir'], a.t('.am-inv'))
        a.clic('.am-inv [data-am="open"]', 0.5)
        a.clic('[data-lb="inv-ok"]', 1)
        r.check('accepté : l\'objectif est là', titre(a) == '0 jour sur 8, à deux, à partir d\'aujourd\'hui', titre(a))
        a.va('home')
        r.check('... et l\'accueil passe à la semaine', not has(a.b, '.am-inv') and has(a.b, '.am-home'))
    with appli([], faits=(4, 5), compte=False) as a:
        a.b.goto(URL + '?ami=LNA2RT7K')
        a.b.until("!!document.querySelector('#board-view .fr-ban')", 10)
        a.clic('#board-view [data-lb="acc"]', 0.5)
        compte(a, 'login')
        r.check('pas connecté : se connecter suffit, l\'ami est ajouté', len(grille(a)) == 2 and grille(a)[1][0] == 'Lina', grille(a))

if partie(5):
    print('[Un mot aux amis]')
    S = {'u-lina': {'days': LUN | MAR | MER | JEU}, 'u-max': {'days': LUN | MER}}
    with appli([LINA, MAX], S, faits=(4, 5), avant=(COPIE,)) as a:
        a.clic(CARTE + '[data-am="push"]')
        a.clic('.mo-dlg [data-mo="copy"]')
        r.check('sur PC : le message est copié, et on le dit', a.message('copié') == 'Message copié : colle-le à tes amis.' and
                a.b.ev('window.__clip').startswith('Il nous manque 7 jours pour notre objectif de la semaine sur Just do.') and
                'ami=' not in a.b.ev('window.__clip'), a.b.ev('window.__clip'))
        a.clic('[data-lb="share"]')
        r.check('l\'invitation parle de l\'objectif, avec le lien et le code', 'objectif à deux chaque semaine' in
                a.b.ev('window.__clip') and a.b.ev('window.__clip').endswith('?ami=K7PMQ2XD') and
                'K7PM-Q2XD' in a.b.ev('window.__clip'), a.b.ev('window.__clip'))
    with appli([LINA], {'u-lina': {'days': 31}}, faits=(4, 5, 6, 7, 8), jour=8, tel=True, avant=(PARTAGE,)) as a:
        a.clic(CARTE + '[data-am="push"]')
        a.clic('.mo-dlg [data-mo="copy"]')
        r.check('sur téléphone : le partage s\'ouvre, à toi de choisir à qui', a.b.ev('window.__share.text') ==
                'Objectif de la semaine atteint ensemble sur Just do : 10 jours !', a.b.ev('window.__share'))

    print('[« + Inviter » fait toujours quelque chose]')
    for nom, k in (('PC, petit écran', {}), ('PC, grand écran où tout tient', dict(w=2560, h=1300)), ('téléphone', dict(tel=True))):
        with appli([LINA], S, faits=(4, 5), avant=(REFUS,), **k) as a:
            a.clic('[data-lb="invite"]', 0.6)
            r.check('%s, partage refusé : le lien est copié, et on le voit' % nom, (a.b.ev('window.__clip') or '').endswith(
                '?ami=K7PMQ2XD') and a.b.ev(
                "Array.from(document.querySelectorAll('.jd-toast,.lb-msg')).some(e=>{var q=e.getBoundingClientRect();"
                "return /Lien copié/.test(e.innerText)&&q.top>=0&&q.bottom<=innerHeight})"), a.b.ev('window.__clip'))
    with appli([LINA], S, faits=(4, 5), tel=True, avant=(REFUS, 'window.__ferme=1;')) as a:
        a.clic('[data-lb="invite"]', 0.6)
        r.check('partage fermé par la personne : rien n\'est copié ni affiché', a.b.ev('window.__clip') is None and
                not has(a.b, '.lb-msg'))

    print('[Retirer un ami, au clavier]')
    with appli([LINA, MAX], S, faits=(4, 5)) as a:
        a.b.ev("document.querySelector('#board-view [data-am=\"go5\"]').focus();true")
        a.b.ev("localStorage.setItem('__weeks',%s);JustDoAmis.sync(true);true" % J(J(dict(S, **{'u-max': {'days': 15}}))))
        a.b.wait(0.5)
        r.check('un ami avance : la carte suit, le clavier reste sur le même bouton', titre(a) == '10 jours sur 15, à trois' and
                a.b.ev("document.activeElement.dataset.am") == 'go5', (titre(a), a.b.ev("document.activeElement.outerHTML")[:80]))
        a.b.ev("document.querySelector('#board-view [data-lb=\"unfriend\"][data-name=\"Max\"]').click();true")
        a.b.wait(0.4)
        a.clic('dialog[open] [data-go]', 1)
        r.check('ami retiré : l\'objectif redevient celui des autres', titre(a) == '6 jours sur 10, à deux', titre(a))
        a.va('home')
        a.b.ev("justdoOpenAccount();true")
        a.b.wait(0.3)
        a.clic('#acc-out', 0.5)
        r.check('déconnexion : plus rien de mes amis, ni à l\'écran ni sur l\'appareil', not has(a.b, '.am-home') and
                a.lit('amis-semaine') is None and 'Lina' not in a.t('#board-view'), a.lit('amis-semaine'))
    with appli([LINA], S, faux={'pseudo': ''}, compte=False, plus=met(auth_session=dict(SESSION, pseudo=''))) as a:
        r.check('compte sans pseudo : on le dit, avec le bouton', 'pas encore de pseudo' in a.t('#board-view .fr-ban') and
                has(a.b, '#board-view .fr-ban [data-lb="acc"]'), a.t('#board-view .fr-ban'))

    print('[Téléphone]')
    dix = [ami('x%d' % i, n, points=100 * i) for i, n in enumerate(
        ['Lina', 'Max', 'Un pseudo vraiment tres long pour voir', 'Zoé', 'Ana', 'Tom', 'Ines', 'Léo', 'Sam', 'Jo'], 1)]
    for w, h in ((390, 844), (360, 640)):
        with appli(dix, {'u-x%d' % i: {'days': i % 16} for i in range(1, 11)}, faits=(4,), tel=(w, h)) as a:
            vu = a.b.ev(
                "(function(){var q=e=>e.getBoundingClientRect();return {large:document.documentElement.scrollWidth,"
                "petits:[...document.querySelectorAll('.am-w button,.fr-plus')].filter(e=>q(e).height<40).length,"
                "noms:[...document.querySelectorAll('.am-t tbody tr')].every(t=>q(t.querySelector('th')).right<=q(t.querySelector('td')).left+1),"
                "rangs:[...document.querySelectorAll('.fr-list .lb-rk')].every(e=>q(e).height<30)}})()")
            r.check('%d px, dix amis : rien ne déborde, tout se touche bien' % w, vu['large'] <= w and not vu['petits'] and
                    vu['noms'] and vu['rangs'], vu)
            r.check('... huit personnes détaillées, les autres comptées', len(grille(a)) == 8 and
                    a.t(CARTE + '.am-more') == 'et 3 autres' and 'à 11' in titre(a), a.t(CARTE + '.am-more'))
            if w == 390:
                a.b.shot('v1140-22-amis-tel')
                a.va('home')
                r.check('l\'accueil : la ligne des amis tient dans l\'écran', a.b.ev(
                    "document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.am-home').offsetHeight<140"))

    print('[En anglais]')
    with appli([LINA, MAX], S, faits=(4, 5), lang='en') as a:
        mots = a.t('#board-view .lb-fr') + ' '
        a.va('home')
        mots += a.t('.am-home')
        r.check('tout est traduit', '8 days out of 15, the three of you' in mots and 'Lina already did today. Your turn.' in mots and
                'WITH YOUR FRIENDS 8/15 days' in mots and not [w for w in (
                    'jour', 'ami', 'semaine', 'Toi', 'Inviter', 'Classement') if w in mots], mots)
    with Appli(extra="['justdo-depart','justdo-voeu-later'].forEach(k=>localStorage.removeItem(k));", lang='en',
               depart=(2027, 1, 7, 15, 0), url=URL + '?ami=LNA2RT7K') as a:
        a.b.until("!!document.querySelector('#am-ov.show')", 8)
        r.check('l\'invitation aussi', 'A friend is waiting for you on Just do' in a.t('#am-ov') and
                a.tous('#am-ov .voeu-acts button') == ['Look around first', 'Join my friend'], a.t('#am-ov'))

if partie(6):
    def reussi(*n):
        """Mes journees reussies de janvier 2027."""
        return met(jours={'v': 1, 'd': {'2027-01-%02d' % x: {'n': 2, 'f': 2, 'w': 1, 'ok': 1, 'ts': 1} for x in n}})

    def etoiles(a, ou=CARTE):
        """Nom, puis les jours etoiles (0 = lundi)."""
        return dict(a.b.ev("Array.from(document.querySelectorAll(%s)).map(x=>[x.querySelector('th').innerText,"
                           "Array.from(x.querySelectorAll('.am-d')).map((d,i)=>d.classList.contains('win')&&d.querySelector('svg')?i:-1)"
                           ".filter(i=>i>=0)])" % J(ou + 'tbody tr')))

    def relit(a):
        """Un echange avec le serveur, tout de suite."""
        a.b.ev("JustDoAmis.sync(true).then(()=>true)")
        a.b.wait(0.3)

    NEUVE, AVANT = 'fr_week_wins', 'fr_week'
    print('[Une etoile pour une journee reussie]')
    AMIS = {'u-lina': {'days': LUN | MAR | MER, 'wins': LUN | MER | JEU}, 'u-max': {'days': LUN | MER, 'wins': None}}
    with appli([LINA, MAX], AMIS, faits=(4, 5), faux={'wins': 'on'}, plus=reussi(4, 6)) as a:
        r.check('les miennes et celles de Lina, seulement sur un jour fait', etoiles(a) == {'Toi': [0], 'Lina': [0, 2], 'Max': []},
                etoiles(a))
        r.check('les jours faits et l\'objectif ne changent pas', titre(a) == '7 jours sur 15, à trois' and grille(a) == [
            ('Toi', '##.?---', '2'), ('Lina', '###?---', '3'), ('Max', '#.#?---', '2')], (titre(a), grille(a)))
        r.check('l\'etoile se lit sans la voir, et elle est expliquee', a.b.ev(
            "document.querySelector('.am-w tbody tr:first-child .am-d').getAttribute('aria-label')") == 'journée réussie' and
            'L\'étoile, c\'est une journée réussie' in a.t(CARTE + '.am-rule'), a.t(CARTE + '.am-rule'))
        env = lignes(a.b, NEUVE)
        r.check('le serveur ne recoit que deux oui / non par jour', env and env[-1] ==
                {'p_start': '2027-01-04', 'p_days': LUN | MAR, 'p_wins': LUN | MER} and not lignes(a.b, AVANT), env)
        a.va('home')
        r.check('l\'accueil complet garde sa ligne', a.t('.am-home').startswith('AVEC TES AMIS 7/15 jours'), a.t('.am-home'))

        print('[Une journee gagnee, ou plus gagnee]')
        n = len(env)
        a.b.ev("JustDoJours.ecrire('2027-01-07',{n:1,f:1,w:1,ok:1});document.dispatchEvent(new CustomEvent('justdo:action'));true")
        ok = a.b.until("JSON.parse(sessionStorage.getItem('__sb')).filter(x=>x.path.indexOf('fr_week_wins')>0).length>%d" % n, 9)
        r.check('gagnee : le serveur l\'apprend', ok and lignes(a.b, NEUVE)[-1]['p_wins'] == LUN | MER | JEU, lignes(a.b, NEUVE)[-1])
        n = len(lignes(a.b, NEUVE))
        a.b.ev("JustDoJours.ecrire('2027-01-07',{n:1,f:0,w:0,ok:1});document.dispatchEvent(new CustomEvent('justdo:action'));true")
        ok = a.b.until("JSON.parse(sessionStorage.getItem('__sb')).filter(x=>x.path.indexOf('fr_week_wins')>0).length>%d" % n, 9)
        r.check('decochee : il l\'apprend aussi', ok and lignes(a.b, NEUVE)[-1]['p_wins'] == LUN | MER, lignes(a.b, NEUVE)[-1])

        print('[Ne pas les montrer]')
        a.va('board')
        r.check('le reglage est la, avec ce que ca montre', a.t(CARTE + '.am-voir') ==
                'Tes amis voient tes journées réussies Juste oui ou non, jamais le nom de tes tâches. Activé', a.t(CARTE + '.am-voir'))
        a.clic(CARTE + '[data-am="voir"]', 0.7)
        r.check('un toucher : non, et c\'est ecrit', lignes(a.b, 'fr_wins_on') == [{'p_on': False}] and
                a.t(CARTE + '[data-am="voir"]') == 'Désactivé' and a.b.ev(
                "document.querySelector('.am-voir button').getAttribute('aria-pressed')") == 'false', lignes(a.b, 'fr_wins_on'))
        relit(a)
        r.check('plus rien ne part', lignes(a.b, NEUVE)[-1]['p_wins'] is None, lignes(a.b, NEUVE)[-1])
        r.check('les amis ne les voient plus, moi si', a.b.ev("localStorage.getItem('__winsmoi')") is None and etoiles(a)['Toi'] == [0] and
                etoiles(a)['Lina'] == [0, 2], etoiles(a))
        a.recharge()
        a.va('board')
        a.b.wait(0.6)
        r.check('le choix reste', a.t(CARTE + '[data-am="voir"]') == 'Désactivé')
        a.clic(CARTE + '[data-am="voir"]', 1)
        r.check('oui a nouveau : elles repartent', a.t(CARTE + '[data-am="voir"]') == 'Activé' and
                lignes(a.b, NEUVE)[-1]['p_wins'] == LUN | MER, lignes(a.b, NEUVE)[-1])

    print('[Le serveur ne les connait pas encore]')
    with appli([LINA], {'u-lina': {'days': 15, 'wins': 15}}, faits=(4,), plus=reussi(4)) as a:
        r.check('la semaine marche comme avant', titre(a) == '5 jours sur 10, à deux' and len(lignes(a.b, NEUVE)) == 1 and
                lignes(a.b, AVANT)[-1] == {'p_start': '2027-01-04', 'p_days': LUN}, (titre(a), lignes(a.b, AVANT)))
        r.check('... sans etoile, ni reglage, ni explication', etoiles(a) == {'Toi': [], 'Lina': []} and not has(a.b, CARTE + '.am-voir') and
                'étoile' not in a.t(CARTE + '.am-rule'), etoiles(a))
        relit(a)
        r.check('il ne le redemande pas a chaque fois', len(lignes(a.b, NEUVE)) == 1 and len(lignes(a.b, AVANT)) >= 2,
                [len(lignes(a.b, NEUVE)), len(lignes(a.b, AVANT))])
        a.passe(25 * 3600)
        a.b.ev("localStorage.setItem('__sbmock',JSON.stringify({wins:'on'}));true")
        relit(a)
        a.b.wait(0.4)
        r.check('le lendemain, le serveur les connait : les etoiles arrivent', etoiles(a) == {'Toi': [0], 'Lina': [0, 1, 2, 3]} and
                has(a.b, CARTE + '.am-voir'), etoiles(a))
        r.check('... et mes journees sont parties du premier coup', a.b.ev("localStorage.getItem('__winsmoi')") == str(LUN),
                a.b.ev("localStorage.getItem('__winsmoi')"))

    print('[Le serveur en panne]')
    with appli([LINA], AMIS, faits=(4,), faux={'wins': 'on'}, plus=reussi(4)) as a:
        a.b.ev("localStorage.setItem('__sbmock',JSON.stringify({wins:'down'}));true")
        a.clic(CARTE + '[data-am="voir"]', 0.5)
        r.check('le reglage ne change pas, et c\'est dit', 'Pas de réponse du serveur' in a.message('serveur') and
                a.t(CARTE + '[data-am="voir"]') == 'Activé' and not a.b.ev("document.querySelector('.am-voir button').disabled"), a.message())
        relit(a)
        r.check('une panne n\'est pas une vieille version : on garde ce qu\'on sait', not lignes(a.b, AVANT) and
                etoiles(a) == {'Toi': [0], 'Lina': [0, 2]}, [lignes(a.b, AVANT), etoiles(a)])

    print('[La semaine d\'avant, l\'anglais, le telephone]')
    with appli([LINA], {'u-lina': {'days': 31, 'wins': 31, 'week': '2027-01-04'}}, faits=(8, 11), jour=11, faux={'wins': 'on'},
               plus=reussi(8)) as a:
        r.check('lundi : aucune vieille etoile', etoiles(a) == {'Toi': [], 'Lina': []}, etoiles(a))
    with appli([LINA, MAX], AMIS, faits=(4, 5), faux={'wins': 'on'}, plus=reussi(4), lang='en', tel=(360, 640)) as a:
        r.check('en anglais', a.t(CARTE + '.am-voir') == 'Your friends can see the days you win Just yes or no, never the names of '
                'your tasks. Enabled' and 'A star is a day won' in a.t(CARTE + '.am-rule') and a.b.ev(
                "document.querySelector('.am-w .am-d.win').getAttribute('aria-label')") == 'day won', a.t(CARTE + '.am-voir'))
        r.check('a 360 px, rien ne depasse et le reglage se touche au doigt', a.b.ev(
            "(function(){var W=innerWidth,b=document.querySelector('.am-voir button').getBoundingClientRect();"
            "return document.documentElement.scrollWidth<=W&&b.right<=W&&b.height>=44&&"
            "[...document.querySelectorAll('.am-w *')].every(e=>e.getBoundingClientRect().right<=W+1)})()"))


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
