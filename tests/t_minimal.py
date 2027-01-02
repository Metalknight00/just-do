# @parties-6
# Le mode minimal (1.19.0) : une seule tache par jour, un bouton « 5 minutes »,
# la serie et les amis. Le choix du premier lancement, cinq minutes sans rien
# noter, un planning deja rempli que rien ne change, rien qui s'ouvre tout
# seul, les amis, les ecrans. La page croit etre le lundi 4 janvier 2027.
import sys
from cdp import Report
from outils import J, SB_URL, annonces, has, partie
from outils_appli import Appli, errs, met
from outils_semaine import LUNDI, VEILLE, controle, focus_faits, semaine, tache

r = Report()
H = '#home-view '
MIN = "localStorage.setItem('justdo-minimal','true');"
NEUF = "['justdo-depart','justdo-voeu-later','justdo-fete','justdo-jour-fete'%s].forEach(k=>localStorage.removeItem(k));"
SANS_FETE = "localStorage.removeItem('justdo-fete');localStorage.removeItem('justdo-jour-fete');"
ECOUTE = ("window.addEventListener('DOMContentLoaded',function(){window.__fetes=[];"
          "new MutationObserver(function(L){L.forEach(function(m){m.addedNodes.forEach(function(n){"
          "if(n.id==='fete-ov')__fetes.push(n.className)})})}).observe(document.body,{childList:true})});")
W = {'n': 1, 'f': 1, 'w': 1, 'ok': 1, 'ts': 1}


def appli(extra='', h=16, m=20, jour=4, ecran=(1280, 900), **k):
    k.setdefault('vue', 'home')
    return Appli(extra=extra, depart=(2027, 1, jour, h, m), avant=(ECOUTE,), w=ecran[0], h=ecran[1], **k)


def nouveau(langue=True, **k):
    return appli(NEUF % ('' if langue else ",'justdo-lang'"), vue=None, **k)


def liste(*t, **k):
    """Un planning en vue Liste, avec ces taches aujourd'hui."""
    return met(discipline_plan=dict({'version': 2, 'mode': 'list', 'config': {}, 'exams': [], 'agenda': {LUNDI: list(t)}}, **k))


def page(a):
    """Ce que dit la page : titre du haut, tache, phrase, gros bouton, boutons."""
    return a.b.ev("""(function(){var q=s=>document.querySelector('#home-view '+s),t=s=>{var e=q(s);
      return e?e.innerText.replace(/\\s+/g,' ').trim():''};var b=q('.mn-rond');
      return {k:t('.mn-k'),t:t('.mn-t'),w:t('.mn-w span'),mot:t('.mn-mot'),rond:b?b.className.replace('mn-rond ',''):'',
        h:t('.mn-h'),actes:[...document.querySelectorAll('#home-view #mn-acts button')].map(e=>e.innerText.trim()),
        changer:!!q('[data-mn="changer"]'),serie:t('.mn-sx b')}})()""")


def ecrit(a, texte, ou=H + '.mn-form'):
    a.b.ev("(function(f){var i=f.querySelector('input');i.value=%s;f.requestSubmit?f.requestSubmit():0;return true})"
           "(document.querySelector(%s).closest('form')||document.querySelector(%s))" % (J(texte), J(ou), J(ou)))
    a.b.wait(0.5)


def agenda(a, k=LUNDI):
    return [(x['title'], x['done'], bool(x.get('top'))) for x in (a.lit('discipline-plan') or {}).get('agenda', {}).get(k, [])]


def journee(a, k=LUNDI):
    j = ((a.lit('jours') or {}).get('d') or {}).get(k)
    return j and (j.get('ok', 0), j['n'], j['f'], j['w'])


def minutes(a, k=LUNDI):
    return (a.stats.get('minByDay') or {}).get(k, 0)


def dessus(a):
    """Ce qui recouvre la page."""
    return a.b.ev("Array.from(document.querySelectorAll('.voeu-ov,dialog[open],#maj-ov')).map(e=>e.id||e.className).join()")


def fini(a, sec=301, fete=False):
    """Les minutes passent ; la fete attendue vient et s'en va."""
    a.passe(sec)
    a.b.until("!document.querySelector('#home-view .mn-rond.is-marche')", 6)
    if fete:
        a.b.until("!!document.getElementById('fete-ov')", 6)
        a.b.until("!document.getElementById('fete-ov')", 9)
    a.b.wait(0.3)


def debord(a, sel='body *'):
    return a.b.ev("""(function(){var W=innerWidth,o=[];document.querySelectorAll(%s).forEach(function(e){var q=e.getBoundingClientRect();
      if(q.width&&q.height&&!e.closest('svg,#amb,#boot,.fx-dot')&&(q.left<-1||q.right>W+1))o.push((e.id||e.className||e.tagName)+'')});
      return [document.documentElement.scrollWidth<=W,o.slice(0,5)]})()""" % J(sel))


# ==========================================================================
if partie(1):
    print('[Quelqu\'un de nouveau choisit « Simple »]')
    with nouveau(langue=False, tel=True) as a:
        a.b.ev("[...document.querySelectorAll('#lang-screen button')].find(e=>/Français/.test(e.innerText)).click();true")
        a.b.until("!!document.querySelector('#dp-ov.show .mn-choix')", 8)
        a.pose()
        r.check('la premiere question : simple ou complet', dessus(a) == 'dp-ov' and a.tous('.mn-choix b') == ['Simple', 'Complet'],
                [dessus(a), a.tous('.mn-choix b')])
        r.check('deux grands boutons, entiers a l\'ecran', a.b.ev(
            "[...document.querySelectorAll('.mn-choix button')].every(e=>{var q=e.getBoundingClientRect();"
            "return q.height>=60&&q.left>=0&&q.right<=innerWidth&&q.bottom<=innerHeight})"))
        a.b.shot('v1190-1-choix')
        a.clic('[data-mode="peu"]', 0.9)
        p = page(a)
        r.check('« Simple » : la page est prete tout de suite', has(a.b, H + '.mn') and dessus(a) == '' and
                p['k'] == 'Une seule chose aujourd\'hui' and p['rond'] == 'is-pret', [p, dessus(a)])
        r.check('ni barre du bas, ni menu, ni rang, ni serie en double', a.b.ev(
            "['#tabbar','#drawer','#menu-btn','#rk-chip','#day-badge','#obs'].every(s=>{var e=document.querySelector(s);"
            "return !e||getComputedStyle(e).display==='none'})"))
        r.check('rien n\'est encore note, aucun planning a remplir', not agenda(a) and p['actes'] == [], [agenda(a), p])
        a.b.wait(4.5)
        r.check('et rien ne s\'ouvre tout seul : pas de question, pas de nouveautes', dessus(a) == '', dessus(a))

        print('[Une tache, cinq minutes, c\'est fait]')
        a.b.ev("document.querySelector('#home-view .mn-form input').value='   ';true")
        a.clic(H + '.mn-form button')
        r.check('champ vide : rien ne se passe', not agenda(a) and page(a)['k'] == 'Une seule chose aujourd\'hui')
        ecrit(a, 'Exercice 4 de maths')
        p = page(a)
        r.check('sa tache est la, et c\'est la seule importante', p['t'] == 'Exercice 4 de maths' and p['k'] == 'Ta tâche du jour' and
                agenda(a) == [('Exercice 4 de maths', False, True)] and journee(a) == (1, 1, 0, 0), [p, agenda(a), journee(a)])
        r.check('le planning est en vue Liste : rien a configurer', a.lit('discipline-plan')['mode'] == 'list')
        a.b.ev("document.querySelector('#home-view .mn-rond').click();true")
        a.b.wait(0.6)
        e, p = a.etat, page(a)
        r.check('un toucher : cinq minutes partent, sans changer de page', e.get('dur') == 300 and e.get('run') and
                p['rond'] == 'is-marche' and p['h'] in ('5:00', '4:59', '4:58') and has(a.b, '#home-view:not(.hidden)'), [e, p])
        r.check('pendant ce temps, on reste dessus : pas de « Changer »', not p['changer'] and p['mot'].startswith('Reste dessus'), p)
        a.passe(60)
        a.b.wait(1)
        h1 = page(a)['h']
        av = a.b.ev("parseFloat(document.querySelector('#home-view .mn-arc .av').style.strokeDashoffset)")
        r.check('le temps et l\'anneau avancent', h1 in ('3:58', '3:57', '3:56', '3:59') and 76 < av < 82, [h1, av])
        a.clic(H + '.mn-rond')
        p = page(a)
        r.check('un autre toucher : pause', p['rond'] == 'is-pause' and p['mot'].startswith('En pause') and p['changer'] and
                not a.etat.get('run'), p)
        a.passe(3600)
        a.clic(H + '.mn-rond')
        r.check('... et on reprend ou on en etait', page(a)['rond'] == 'is-marche' and page(a)['h'] >= '3:5', page(a))
        fini(a, fete=True)
        p = page(a)
        r.check('cinq minutes de faites : encore, ou c\'est fait ?', p['rond'] == 'is-fini' and p['actes'] == ['C\'est fait'] and
                p['mot'] == '5 minutes de faites. Tu continues, ou c\'est fait ?' and minutes(a) == 5, [p, minutes(a)])
        r.check('la serie est lancee, la journee pas encore gagnee', p['serie'] == '1 jour de série' and journee(a) == (1, 1, 0, 0),
                [p, journee(a)])
        r.check('pas de message en plus : tout est deja dit sur la page', not has(a.b, '.jd-toast.show'), a.t('.jd-toast'))
        f1 = a.b.ev('__fetes.length')
        a.clic(H + '[data-mn="fait"]', 0.4)
        a.b.until("__fetes.length>%d" % f1, 3)
        r.check('« C\'est fait » : journee reussie, avec sa fete', journee(a) == (1, 1, 1, 1) and a.b.ev('__fetes.length') == f1 + 1,
                [journee(a), a.b.ev('__fetes')])
        a.b.until("!document.getElementById('fete-ov')", 9)
        p = page(a)
        r.check('la page le montre, et on peut s\'arreter la', p['k'] == 'Journée réussie' and p['rond'] == 'is-win' and
                p['mot'] == 'Tu peux t\'arrêter là. À demain.' and p['actes'] == ['Encore 5 minutes', 'Pas encore fini'], p)
        r.check('l\'etoile du jour est dans la semaine', a.b.ev(
            "document.querySelector('#home-view .mn-j.auj .win').getAttribute('aria-label')") == 'lundi : journée réussie')
        a.b.shot('v1190-2-reussie')
        a.clic(H + '[data-mn="defait"]')
        r.check('« Pas encore fini » revient en arriere', journee(a) == (1, 1, 0, 0) and page(a)['t'] == 'Exercice 4 de maths' and
                page(a)['k'] == 'Ta tâche du jour' and agenda(a)[0][1] is False, [journee(a), page(a)])
        a.clic(H + '[data-mn="fait"]', 0.6)
        r.check('refaite : gagnee, sans deuxieme fete', journee(a) == (1, 1, 1, 1) and a.b.ev('__fetes.length') == f1 + 1)
        a.recharge()
        a.b.wait(1)
        r.check('rouverte : on retrouve la meme page', page(a)['k'] == 'Journée réussie' and a.lit('minimal') is True and dessus(a) == '',
                [page(a), dessus(a)])

    print('[« Complet » : comme avant]')
    with nouveau(tel=True) as a:
        a.b.until("!!document.querySelector('#dp-ov.show .mn-choix')", 8)
        a.croix(20 * 3600)
        a.ouvre()
        r.check('fermee sans repondre : la question revient le lendemain', a.b.until(
            "!!document.querySelector('#dp-ov.show .mn-choix')", 8) and dessus(a) == 'dp-ov', dessus(a))
        a.clic('[data-mode="tout"]', 0.9)
        r.check('les trois premiers pas suivent', dessus(a) == 'voeu-ov' and 'ÉTAPE 1 SUR 3' in a.t('#voeu-ov').upper(), a.t('#voeu-ov')[:50])
        a.clic('#voeu-ov [data-later]', 1)
        a.clic('#dp-ov [data-goal="prod"]', 0.5)
        r.check('... jusqu\'a la premiere action', 'Lancer 5 minutes' in a.t('#dp-ov'), a.t('#dp-ov'))
        a.clic('#dp-ov [data-later]', 0.8)
        r.check('... et l\'accueil complet', has(a.b, '#hm-log-slot') and not has(a.b, H + '.mn') and
                a.b.ev("getComputedStyle(document.querySelector('#tabbar')).display") != 'none')
        a.recharge()
        a.b.wait(2.5)
        r.check('on ne redemande pas', dessus(a) == '', dessus(a))

# ==========================================================================
if partie(2):
    print('[Rien en tete : cinq minutes sur ce qu\'on veut]')
    with appli(MIN + SANS_FETE, tel=True) as a:
        r.check('la page le propose', 'Lance 5 minutes sur ce que tu veux' in page(a)['mot'], page(a))
        a.clic(H + '.mn-rond', 0.5)
        r.check('elles partent', a.etat.get('dur') == 300 and a.etat.get('run') and a.b.ev('JustDoPomo.get().title') == 'Mes 5 minutes',
                a.b.ev('JSON.stringify(JustDoPomo.get())'))
        r.check('rien n\'est ecrit dans le planning avant la fin', not agenda(a), agenda(a))
        a.passe(301)
        a.b.until("__fetes.length>0", 8)
        a.b.wait(0.6)
        r.check('a la fin, la journee est gagnee', agenda(a) == [('Mes 5 minutes', True, True)] and journee(a) == (1, 1, 1, 1),
                [agenda(a), journee(a)])
        r.check('serie et journee : une seule fete', a.b.ev('__fetes.length') == 1, a.b.ev('__fetes'))
        a.b.until("!document.getElementById('fete-ov')", 9)
        a.b.wait(1.5)
        p = page(a)
        r.check('... toujours une seule, et la page dit bravo', a.b.ev('__fetes.length') == 1 and p['k'] == 'Journée réussie' and
                p['actes'] == ['Encore 5 minutes'], [a.b.ev('__fetes'), p])
        r.check('ces minutes-la ne se barrent pas comme une tache', not has(a.b, H + '.mn-t.is-done') and p['t'] == 'Mes 5 minutes')
        a.clic('[data-mn="encore"]', 0.5)
        r.check('« Encore 5 minutes » repart, la journee reste gagnee', page(a)['rond'] == 'is-marche' and page(a)['k'] == 'Journée réussie' and
                page(a)['actes'] == [], page(a))
        fini(a)
        r.check('dix minutes en tout, et toujours une seule chose notee', minutes(a) == 10 and len(agenda(a)) == 1 and
                page(a)['rond'] == 'is-win', [minutes(a), agenda(a), page(a)])

    print('[Appli fermee pendant les cinq minutes]')
    with appli(MIN, tel=True) as a:
        a.clic(H + '.mn-rond', 0.5)
        a.croix(900)
        a.ouvre(vue='home')
        a.b.until("!!document.querySelector('#home-view .mn-rond.is-win')", 6)
        r.check('au retour, elles comptent', minutes(a) == 5 and journee(a) == (1, 1, 1, 1) and page(a)['rond'] == 'is-win',
                [minutes(a), journee(a), page(a)])
    with appli(MIN, tel=True) as a:
        a.clic(H + '.mn-rond', 0.5)
        a.passe(120)
        a.b.wait(0.8)
        a.clic(H + '.mn-rond')
        r.check('arretees au bout de deux minutes : rien de gagne', journee(a) is None and not agenda(a) and page(a)['rond'] == 'is-pause',
                [journee(a), agenda(a), page(a)])
        ecrit(a, 'Lire 10 pages')
        r.check('une tache ecrite entre-temps prend la place', page(a)['t'] == 'Lire 10 pages' and journee(a) == (1, 1, 0, 0), page(a))

    print('[C\'est fait pendant que le minuteur tourne]')
    with appli(MIN + liste(tache('a', 'DM de maths')), tel=True) as a:
        a.clic(H + '.mn-rond', 0.5)
        a.passe(181)
        a.b.wait(0.8)
        a.clic(H + '[data-mn="fait"]', 0.8)
        r.check('il s\'arrete, les trois minutes sont gardees', not a.etat.get('run') and minutes(a) == 3 and
                page(a)['rond'] == 'is-win' and journee(a) == (1, 1, 1, 1), [a.etat, minutes(a), page(a)])
        r.check('il ne reste rien en pause', a.b.ev('JustDoPomo.get().paused') is False)

    print('[Deux fenetres]')
    with appli(MIN + liste(tache('a', 'DM de maths')), tel=False) as a:
        b1 = a.b
        b2 = a.ouvre(vue='home')
        b2.ev("document.querySelector('#home-view .mn-rond').click();true")
        ok = b1.until("!!document.querySelector('#home-view .mn-rond.is-marche')", 5)
        r.check('lance dans l\'une, l\'autre suit', ok)
        a.passe(60)
        b1.wait(0.8)
        b1.ev("document.querySelector('#home-view .mn-rond').click();true")
        r.check('mis en pause dans l\'autre, pareil : les deux proposent de reprendre', b2.until(
            "!!document.querySelector('#home-view .mn-rond.is-pause')", 5) and b1.until(
            "!!document.querySelector('#home-view .mn-rond.is-pause')", 5))
        b2.ev("document.querySelector('#home-view [data-mn=\"fait\"]').click();true")
        r.check('coche dans l\'une : gagne dans les deux', b1.until("!!document.querySelector('#home-view .mn-rond.is-win')", 5) and
                journee(a) == (1, 1, 1, 1), journee(a))

# ==========================================================================
if partie(3):
    print('[Quelqu\'un qui a deja tout un planning]')
    PLAN = semaine(agenda={'2027-01-03': [tache('h1', 'Vocabulaire d\'anglais')],
                           LUNDI: [tache('a', 'DM de maths'), tache('b', 'Lire 10 pages', cat='hobby'),
                                   tache('c', 'Dentiste', cat='hobby', start=1140, end=1170)]},
                   exams=[controle('2027-01-06')])
    DON = met(discipline_plan=PLAN, pomo_stats=focus_faits(**VEILLE))
    brut = "localStorage.getItem('justdo-discipline-plan')"
    with appli(DON, vue='settings') as a:
        avant = a.b.ev(brut)
        r.check('Parametres le propose a tout le monde', a.t('[data-mn="bascule"]') == 'Désactivé' and
                a.b.ev("document.querySelector('[data-mn=\"bascule\"]').getAttribute('aria-pressed')") == 'false')
        a.clic('[data-mn="bascule"]', 0.8)
        p = page(a)
        r.check('active : la page minimale, avec ce qui presse le plus', p['k'] == 'Ta tâche du jour' and p['t'] and p['w'], p)
        r.check('un message le dit, avec « Annuler »', 'Mode minimal activé. Rien n\'est effacé.' in a.message('Mode minimal'), a.message())
        a.b.wait(1)
        r.check('le planning n\'a pas change d\'une virgule', a.b.ev(brut) == avant and journee(a) in (None, (0, 3, 0, 0)), journee(a))
        a.clic('.jd-toast button', 0.6)
        r.check('« Annuler » remet tout', has(a.b, '#hm-log-slot') and a.b.ev(brut) == avant and a.lit('minimal') is False)
        a.b.ev("JustDoMinimal.mets(true);true")
        a.b.wait(0.6)

        print('[Changer de tache]')
        premier = page(a)['t']
        a.clic(H + '[data-mn="changer"]', 0.6)
        L = a.tous('.mn-dlg [data-i] b')
        r.check('une petite fenetre : ecrire, ou choisir parmi quatre au plus', 2 <= len(L) <= 4 and premier not in L and
                has(a.b, '.mn-dlg input[name="q"]'), [premier, L])
        a.b.ev("[...document.querySelectorAll('.mn-dlg [data-i]')].find(e=>/DM de maths/.test(e.innerText)).click();true")
        a.b.wait(0.6)
        r.check('choisie : elle devient la seule importante du jour', page(a)['t'] == 'DM de maths' and journee(a)[:2] == (1, 1) and
                [x for x in agenda(a) if x[2]] == [('DM de maths', False, True)], [page(a), journee(a), agenda(a)])
        r.check('les autres taches sont toujours la', len(agenda(a)) == 3, agenda(a))
        a.clic(H + '[data-mn="changer"]', 0.6)
        ecrit(a, 'Exposé d\'histoire', '.mn-dlg form')
        r.check('ecrite : elle prend la place, l\'autre reste dans la liste', page(a)['t'] == 'Exposé d\'histoire' and journee(a)[:2] == (1, 1) and
                ('DM de maths', False, False) in agenda(a) and ('Exposé d\'histoire', False, True) in agenda(a), [page(a), agenda(a)])
        a.clic(H + '[data-mn="changer"]', 0.6)
        n = len(agenda(a))
        a.b.ev("[...document.querySelectorAll('.mn-dlg [data-jette]')].find(e=>/Lire 10 pages|DM de maths/.test(e.getAttribute('aria-label'))).click();true")
        a.b.wait(0.4)
        r.check('une tache mal ecrite se retire', len(agenda(a)) == n - 1 and 'Tâche retirée' in a.message('Tâche retirée'), agenda(a))
        a.clic('.jd-toast button', 0.5)
        r.check('... et revient avec « Annuler »', len(agenda(a)) == n, agenda(a))
        a.b.ev("var d=document.querySelector('dialog[open]');if(d)d.close();true")
        a.b.wait(0.3)

        print('[Lancer, puis revenir dans tout Just do]')
        a.clic(H + '.mn-rond', 0.5)
        r.check('lancer ne coche pas trois importantes d\'un coup : une seule', journee(a)[:2] == (1, 1), journee(a))
        a.clic(H + '[data-mn="tout"]', 0.8)
        r.check('« Afficher tout Just do » : l\'accueil complet revient', has(a.b, '#hm-log-slot') and not has(a.b, H + '.mn') and
                a.b.ev("getComputedStyle(document.querySelector('#drawer')).display") != 'none')
        r.check('le minuteur tourne toujours', a.etat.get('run') is True)
        a.va('plan')
        r.check('le planning montre la meme importante', 'Exposé d\'histoire' in a.t('#plan-view .dj-hero, #plan-view .dj-jour'),
                a.t('#plan-view .dj-jour')[:160])
        r.check('le controle est toujours la', len(a.lit('discipline-plan')['exams']) == 1)

    print('[Trois importantes deja choisies]')
    TROIS = {LUNDI: {'n': 3, 'f': 1, 'w': 0, 'ok': 1, 'i': {'a': 1, 'b': 0, 'c': 0}, 'ts': 1}}
    with appli(MIN + liste(tache('a', 'DM de maths', top=True, done=True), tache('b', 'Anglais', top=True), tache('c', 'Lecture', top=True)) +
               met(jours={'v': 1, 'd': TROIS})) as a:
        p = page(a)
        r.check('elles restent, une a la fois', p['k'] == 'Ta tâche du jour · 2 sur 3' and p['t'] == 'Anglais', p)
        a.clic(H + '[data-mn="fait"]', 0.5)
        r.check('faite : la suivante arrive', page(a)['k'] == 'Ta tâche du jour · 3 sur 3' and page(a)['t'] == 'Lecture' and
                journee(a) == (1, 3, 2, 0), [page(a), journee(a)])
        a.clic(H + '[data-mn="fait"]', 0.5)
        r.check('la derniere : journee reussie', page(a)['rond'] == 'is-win' and journee(a) == (1, 3, 3, 1), [page(a), journee(a)])

# ==========================================================================
if partie(4):
    print('[Rien ne derange]')
    with appli(MIN + "localStorage.setItem('justdo-seen-version','1.15.0');localStorage.removeItem('justdo-voeu-later');" +
               liste(tache('a', 'DM de maths')), tel=True) as a:
        a.b.wait(5)
        r.check('ni nouveautes, ni question', dessus(a) == '', dessus(a))
        r.check('... et les nouveautes ne sont pas notees comme lues', a.b.ev("localStorage.getItem('justdo-seen-version')") == '1.15.0')
        a.b.ev("""(function(){var el=document.querySelector('.mn-t'),mk=(x)=>new Touch({identifier:7,target:el,clientX:x,clientY:300});
          var o=(l,c)=>({bubbles:true,cancelable:true,touches:l,changedTouches:c});
          el.dispatchEvent(new TouchEvent('touchstart',o([mk(330)],[mk(330)])));el.dispatchEvent(new TouchEvent('touchend',o([],[mk(60)])));
          return true})()""")
        a.b.wait(0.5)
        r.check('glisser ne change pas de page', has(a.b, '#home-view:not(.hidden) .mn'))
        a.b.ev("location.hash='plan';true")
        a.b.wait(0.7)
        r.check('une notification ouvre sa page, avec « Retour »', has(a.b, '#plan-view:not(.hidden)') and a.b.ev(
            "(function(){var e=document.querySelector('#mn-back').getBoundingClientRect();return e.width>60&&e.height>=40&&e.left>=0})()"))
        r.check('toujours pas de barre du bas', a.b.ev("getComputedStyle(document.querySelector('#tabbar')).display") == 'none')
        a.clic('#mn-back', 0.5)
        r.check('« Retour » ramene a la page', has(a.b, '#home-view:not(.hidden) .mn') and a.b.ev(
            "getComputedStyle(document.querySelector('#mn-back')).display") == 'none')
        a.clic(H + '[data-mn="reglages"]', 0.5)
        a.b.wait(0.4)
        a.b.ev('history.back();true')
        a.b.wait(0.7)
        r.check('le bouton retour du telephone aussi', has(a.b, '#home-view:not(.hidden) .mn'))
        a.clic(H + '[data-mn="tout"]', 0.5)
        a.recharge()
        ok = a.b.until("!!document.getElementById('maj-ov')", 8)
        r.check('de retour dans tout Just do, les nouveautes sont la', ok and a.b.ev(
            "[...document.querySelectorAll('.maj-sec .maj-v')].map(e=>e.textContent).join()") == ','.join(annonces('1.15.0')))
    with appli(MIN + liste(tache('a', 'DM de maths'))) as a:
        for key, vk in (('2', 50), ('p', 80), ('f', 70), ('n', 78), ('t', 84), (' ', 32)):
            a.b.key(key, vk=vk)
        a.b.wait(0.5)
        r.check('au clavier, pas de page cachee ouverte par erreur', has(a.b, '#home-view:not(.hidden) .mn') and dessus(a) == '' and
                not a.etat.get('run'), [dessus(a), a.etat])
        a.b.ev("document.querySelector('#home-view .mn-rond').focus();true")
        a.b.ev("document.activeElement.click();true")
        a.b.wait(0.4)
        r.check('le clavier garde sa place quand le bouton change', a.b.ev(
            "document.activeElement===document.querySelector('#home-view .mn-rond.is-marche')"))
        r.check('le gros bouton dit ce qu\'il fait', a.b.ev(
            "document.querySelector('#home-view .mn-rond').getAttribute('aria-label')") == 'Mettre en pause')
        a.passe(60)
        a.b.wait(0.8)
        a.b.ev("window.__p=document.querySelector('#mn-mot');document.querySelector('#home-view .mn-rond').click();true")
        a.b.wait(0.4)
        r.check('la phrase est annoncee : meme element, nouveau texte', a.b.ev(
            "window.__p===document.querySelector('#mn-mot')&&__p.getAttribute('aria-live')==='polite'&&/^En pause/.test(__p.textContent)"))

    print('[Un focus lance ailleurs]')
    with appli(MIN + liste(tache('a', 'DM de maths'))) as a:
        a.b.ev("pomoFocus({title:'Philosophie',est:1});true")
        a.b.wait(0.5)
        a.va('home')
        p = page(a)
        r.check('la page le montre, sans le confondre avec la tache', p['rond'] == 'is-marche' and p['mot'] == 'En cours : Philosophie' and
                p['t'] == 'DM de maths' and p['h'] > '24', p)
        a.clic(H + '[data-mn="fait"]', 0.5)
        r.check('cocher la tache ne l\'arrete pas', a.etat.get('run') is True and journee(a) == (1, 1, 1, 1), journee(a))

    print('[Le jour change]')
    with appli(MIN + liste(tache('a', 'DM de maths'), tache('b', 'Anglais')), h=23, m=50) as a:
        a.b.ev("JustDoPlan.une.prend(JustDoPlan.une.autres().find(c=>c.title==='Anglais').c);homeShow();true")
        a.b.wait(0.3)
        r.check('le soir, la tache choisie', page(a)['t'] == 'Anglais', page(a))
        a.clic(H + '[data-mn="fait"]', 0.5)
        a.passe(900)
        a.b.ev("homeShow();true")
        a.b.wait(0.4)
        p = page(a)
        r.check('apres minuit, une nouvelle chose, reportee de la veille', p['rond'] == 'is-pret' and p['t'] == 'DM de maths' and
                'mardi' in a.t(H + '.home-date').lower(), [p, a.t(H + '.home-date')])
        r.check('hier reste une journee reussie', journee(a) == (1, 1, 1, 1) and a.b.ev(
            "document.querySelector('#home-view .mn-j .win').getAttribute('aria-label')") == 'lundi : journée réussie')

# ==========================================================================
if partie(5):
    SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1', 'user': {'id': 'u-test', 'email': 'test@example.invalid'},
               'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}

    def ami(cle, nom):
        return {'user_id': 'u-' + cle, 'pseudo': nom, 'rank_id': 1, 'points': 500, 'streak': 1, 'updated_at': '2027-01-07T12:00:00Z'}

    def avec(amis, semaines, **k):
        return met(auth_session=SESSION) + "localStorage.setItem('__friends',%s);localStorage.setItem('__weeks',%s);localStorage.setItem('__sbmock',%s);" % (
            J(J(amis)), J(J(semaines)), J(J(dict({'wins': 'on'}, **k))))

    FAITS = met(data={'prod': {'2027-01-04': {'value': 1}, '2027-01-06': {'value': 1}}, 'sleep': {}, 'gym': {}},
                jours={'v': 1, 'd': {'2027-01-04': W}})
    print('[Avec des amis]')
    with appli(MIN + FAITS + liste(tache('a', 'DM de maths')) + avec([ami('lina', 'Lina'), ami('max', 'Max')], {
            'u-lina': {'days': 15, 'wins': 5}, 'u-max': {'days': 1}}), jour=7, tel=True) as a:
        a.b.until("!!document.querySelector('#home-view .am-w .am-t')", 8)
        r.check('leur semaine est sur la page', '7 jours sur 15' in a.t(H + '.am-n') and a.tous(H + '.am-t tbody th') == ['Toi', 'Lina', 'Max'],
                a.t(H + '.am-w'))
        r.check('un seul « 5 minutes » : le gros bouton', a.tous(H + '.am-acts button') == ['Motiver mes amis', 'Voir mes amis'] and
                not has(a.b, H + '[data-am="go5"]'), a.tous(H + '.am-acts button'))
        r.check('ma semaine n\'est pas montree deux fois', not has(a.b, H + '.mn-sem'))
        r.check('les etoiles ont leur couleur', a.b.ev("getComputedStyle(document.querySelector('#home-view .am-d.win svg')).fill") ==
                'rgb(240, 201, 94)', a.b.ev("getComputedStyle(document.querySelector('#home-view .am-d.win svg')).fill"))
        a.clic(H + '[data-am="open"]', 0.7)
        r.check('« Voir mes amis » ouvre l\'onglet, avec « Retour »', has(a.b, '#board-view:not(.hidden) .am-voir') and
                a.b.ev("document.querySelector('#mn-back').offsetWidth>0"))
        a.clic('#mn-back', 0.5)
        r.check('« Retour »', has(a.b, '#home-view:not(.hidden) .mn'))
        a.clic(H + '[data-mn="fait"]', 0.6)
        r.check('ma journee gagnee se voit tout de suite dans leur tableau', a.b.ev(
            "[...document.querySelectorAll('#home-view .am-t .me .am-d')].map(e=>e.className.replace('am-d ','')).join()") ==
                'on win,off,on,on win,next,next,next', a.b.ev(
            "[...document.querySelectorAll('#home-view .am-t .me .am-d')].map(e=>e.className).join()"))
    print('[Sans ami, sans compte, invite]')
    with appli(MIN + liste(tache('a', 'DM de maths')), tel=True) as a:
        r.check('sans compte : ma semaine, et une invitation', len(a.b.ev("[...document.querySelectorAll('#home-view .mn-j')].map(e=>1)")) == 7 and
                a.t(H + '.mn-inv b') == 'À deux, on lâche moins', a.t(H + '.mn-d'))
        a.clic(H + '[data-mn="amis"]', 0.7)
        r.check('... qui ouvre l\'onglet Amis', has(a.b, '#board-view:not(.hidden) .lb-fr'))
    with appli(MIN + liste(tache('a', 'DM de maths')) + avec([], {}), jour=7, tel=True) as a:
        ok = a.b.until("!!document.querySelector('#home-view .mn-inv')", 8)
        r.check('avec un compte mais sans ami : pareil', ok and not has(a.b, H + '.am-w'))
    with appli(MIN + liste(tache('a', 'DM de maths')) + avec([ami('lina', 'Lina')], {}, week='off'), jour=7, tel=True) as a:
        a.b.wait(1.5)
        r.check('le serveur ne repond pas a cette question : rien de faux', not has(a.b, H + '.am-w') and not has(a.b, H + '.mn-inv') and
                has(a.b, H + '.mn-sem'))
    with appli(MIN + liste(tache('a', 'DM de maths')) + "localStorage.setItem('justdo-ami-pending','LNA2RT7K');", tel=True) as a:
        r.check('invitation d\'un ami en attente : elle passe devant', a.tous(H + '#mn-am > *')[0].startswith('Ton ami t\'attend') and
                not has(a.b, H + '.mn-inv'), a.tous(H + '#mn-am > *'))

# ==========================================================================
if partie(6):
    print('[Les ecrans]')
    LONG = 'Exercices 12 à 15 page 214, avec la démonstration du théorème des gendarmes'
    HIERS = met(data={'prod': {'2027-01-02': {'value': 1}, '2027-01-03': {'value': 1}}, 'sleep': {}, 'gym': {}},
                jours={'v': 1, 'd': {'2027-01-03': W}})
    for w, h in ((1366, 670), (1440, 740), (1920, 950), (1024, 700)):
        with appli(MIN + HIERS + liste(tache('a', 'DM de maths : exercices 12 à 15')), ecran=(w, h + 95)) as a:
            a.pose()
            q = a.b.ev("""(function(){var b=s=>document.querySelector('#home-view '+s).getBoundingClientRect(),u=b('.mn-une'),s=b('.mn-serie');
              return [Math.round(b('#mn-acts').bottom),innerHeight,u.right<s.left,Math.abs(u.top-s.top)<2,Math.round(u.left),Math.round(innerWidth-s.right)]})()""")
            r.check('%d x %d : la tache et ses boutons tiennent sans defiler, a cote de la serie' % (w, h), q[0] < q[1] and q[2] and q[3], q)
            d = debord(a)
            r.check('... rien ne depasse, et c\'est centre', d[0] and not d[1] and abs(q[4] - q[5]) < 24, [d, q])
            if w == 1366:
                a.b.shot('v1190-3-portable')
    for tel, lang in (((390, 844), 'fr'), ((375, 667), 'fr'), ((360, 640), 'en')):
        with appli(MIN + HIERS + liste(tache('a', LONG)), tel=tel, lang=lang) as a:
            a.pose()
            d = debord(a)
            r.check('%d x %d, %s : rien ne depasse, meme avec un long titre' % (tel[0], tel[1], lang), d[0] and not d[1], d)
            petits = a.b.ev("""[...document.querySelectorAll('#home-view .mn button')].filter(e=>e.offsetWidth).map(e=>{var q=e.getBoundingClientRect(),
              s=getComputedStyle(e,'::after'),z=e.classList.contains('mn-l')?16:0;return [e.innerText.trim().slice(0,18),Math.round(q.width+z),Math.round(q.height+z)]})
              .filter(x=>x[1]<44||x[2]<44)""")
            r.check('... tout se touche au doigt (44 px)', petits == [], petits)
            r.check('... le gros bouton est entier a l\'ecran', a.b.ev(
                "document.querySelector('#home-view .mn-rond').getBoundingClientRect().bottom<=innerHeight"))
            if lang == 'en':
                p = page(a)
                r.check('en anglais', p['k'] == 'Your task for today' and p['actes'] == ['It\'s done'] and p['serie'] == '2 day streak' and
                        a.tous(H + '.mn-bas button') == ['Settings', 'Show all of Just do'] and 'Good afternoon' in a.t(H + '.mn-hi') and
                        not any(x in a.t(H + '.mn').lower() for x in ('aujourd', 'tâche', 'minutes de')), [p, a.t(H + '.mn')])
                a.clic(H + '[data-mn="reglages"]', 0.5)
                r.check('... « Back », et la carte des reglages', a.t('#mn-back') == 'Back' and 'Minimal mode' in a.t('#settings-view') and
                        a.t('[data-mn="bascule"]') == 'Enabled')
                a.clic('#mn-back', 0.4)
                a.clic(H + '[data-mn="changer"]', 0.6)
                r.check('... et la petite fenetre', a.t('.mn-dlg h3') == 'Just one thing today' and a.tous('.mn-dlg .dlg-actions button') == ['Cancel'],
                        a.t('.mn-dlg'))
    with nouveau(tel=(360, 640), lang='en') as a:
        a.b.until("!!document.querySelector('#dp-ov.show .mn-choix')", 8)
        a.pose()
        r.check('le choix du debut, en anglais, a 360 px', a.tous('.mn-choix b') == ['Simple', 'Full'] and debord(a, '#dp-ov *')[1] == [] and a.b.ev(
            "document.querySelector('#dp-ov .voeu-card').getBoundingClientRect().bottom<=innerHeight"), [a.tous('.mn-choix b'), debord(a, '#dp-ov *')])

    print('[Calme]')
    with appli(MIN + met(perf=True) + liste(tache('a', 'DM de maths')), tel=True) as a:
        r.check('mode Performance et mode minimal ensemble', a.b.ev(
            "document.documentElement.classList.contains('perf-mode')&&document.documentElement.classList.contains('mn-on')"))
        a.clic(H + '.mn-rond', 0.4)
        a.clic(H + '[data-mn="fait"]', 0.4)
        r.check('... rien ne bouge dans la page', a.b.ev(
            "document.getAnimations().filter(x=>x.playState==='running'&&x.effect.target&&x.effect.target.closest&&x.effect.target.closest('.mn')).length") == 0)
    with appli(MIN + liste(tache('a', 'DM de maths')), tel=True) as a:
        a.b.ev("window.__n=document.querySelector('#home-view .mn-serie');window.__r=document.querySelector('#home-view .mn-rond');homeShow();true")
        a.b.ev("document.dispatchEvent(new CustomEvent('justdo:amis'));true")
        a.b.wait(0.4)
        r.check('un rafraichissement ne redessine pas ce qui n\'a pas change', a.b.ev(
            "__n===document.querySelector('#home-view .mn-serie')&&__r===document.querySelector('#home-view .mn-rond')"))
        a.clic(H + '.mn-serie', 0.5)
        r.check('toucher la serie ouvre son detail', a.b.ev("!!document.querySelector('dialog[open]')") and 'série' in a.t('dialog[open]').lower())
    with appli(MIN, tel=True) as a:
        a.b.ev("document.querySelector('#home-view .mn-form input').value='Expo';document.querySelector('#home-view .mn-form input').focus();"
               "document.dispatchEvent(new CustomEvent('justdo:amis'));homeShow();true")
        a.b.wait(0.4)
        r.check('ce qu\'on est en train d\'ecrire reste', a.b.ev(
            "document.activeElement.value==='Expo'&&document.activeElement.name==='q'"))

print('[Erreurs de page]')
r.check('aucune erreur JavaScript', not errs, errs[:3])


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
