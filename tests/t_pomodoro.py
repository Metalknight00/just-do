# @parties-4
# Le Pomodoro de la 1.14.0 : la pause longue arrive tous les n pomodoros (et
# pas parce qu'on en a fait hier), fermer l'appli sur PC met le focus en pause,
# le temps de pause est compte a part, Progres reagit au survol.
import sys
from cdp import Report
from outils import J, click, partie, text
from outils_appli import Appli, errs, lignes, met, nb

r = Report()
FOCUS, COURTE, LONGUE = 1500, 300, 900
MODE = "document.querySelector('.pomo-card .pomo-tabs .on').textContent"


def finit(a):
    """Le minuteur en cours va au bout."""
    avant = a.etat['mode']
    a.passe(a.etat['dur'] + 1)
    a.b.until("JSON.parse(localStorage.getItem('justdo-pomo-state')).mode!==%s" % J(avant), 20)
    a.b.wait(0.2)
    return a.etat


def pomodoro(a):
    """Un focus entier. Rend ce qui est propose apres."""
    if a.etat.get('mode', 'focus') != 'focus':
        a.clic('#p-skip')
    a.clic('#p-toggle')
    return finit(a)


def serie(a):
    return a.t('.pomo-round')


# ==========================================================================
if partie(1):
    print('[La pause longue, tous les 4 pomodoros]')
    # l'ancien compteur ne repartait jamais : 3 pomodoros faits la veille
    with Appli(vue='pomo', extra=met(pomo_state={
            'mode': 'focus', 'preset': 'a', 'rem': 1500, 'dur': 1500, 'run': False,
            'endAt': None, 'doneCount': 3, 'activeId': None, 'link': None})) as a:
        r.check('reperes de la serie sous le minuteur', serie(a) == 'Pomodoro 1 sur 4', serie(a))
        s = pomodoro(a)
        r.check('1er pomodoro du jour : pause courte, meme avec un vieux compteur',
                s['mode'] == 'short' and s['dur'] == COURTE, s)
        r.check('... et la suite est annoncee', serie(a) ==
                'Pause longue dans 3 pomodoros', serie(a))
        suite = [pomodoro(a)['mode'] for _ in range(3)]
        r.check('2e et 3e : courte ; 4e : longue de 15 minutes', suite == [
            'short', 'short', 'long'] and a.etat['dur'] == LONGUE, [suite, a.etat])
        r.check('la pause longue dit pourquoi', serie(a) == '4 pomodoros faits : pause longue',
                serie(a))
        a.b.shot('v1140-1-pause-longue')
        a.clic('#p-toggle')
        finit(a)
        r.check('apres elle, une nouvelle serie', a.etat['mode'] == 'focus' and
                serie(a) == 'Pomodoro 1 sur 4', [a.etat['mode'], serie(a)])
        suite = [pomodoro(a)['mode'] for _ in range(4)]
        r.check('encore 4 : longue a la fin seulement', suite == [
            'short', 'short', 'short', 'long'], suite)
        a.clic('#p-skip')
        r.check('pause longue passee : la serie repart aussi', serie(a) == 'Pomodoro 1 sur 4',
                serie(a))

        print('[Changer d\'avis]')
        pomodoro(a)
        a.clic('#p-skip')
        r.check('2e de la serie', serie(a) == 'Pomodoro 2 sur 4', serie(a))
        a.clic('#pomo-view [data-m="long"]')
        a.clic('#pomo-view [data-m="focus"]')
        r.check('« Pause longue » touchee sans la lancer : rien n\'est perdu',
                serie(a) == 'Pomodoro 2 sur 4', serie(a))
        a.clic('#pomo-view [data-m="long"]')
        a.clic('#p-toggle')
        a.passe(120)
        a.b.wait(0.4)
        a.clic('#pomo-view [data-m="focus"]')
        r.check('pause longue prise plus tot : la serie repart', serie(a) ==
                'Pomodoro 1 sur 4', serie(a))

        print('[Le lendemain]')
        for _ in range(3):
            pomodoro(a)
        a.clic('#p-skip')
        r.check('le soir : 3 faits', serie(a) == 'Pomodoro 4 sur 4', serie(a))
        a.croix(16 * 3600)
        a.ouvre(vue='pomo')
        r.check('le lendemain, on repart a 1', serie(a) == 'Pomodoro 1 sur 4', serie(a))
        s = pomodoro(a)
        r.check('... donc pause courte apres le premier', s['mode'] == 'short', s['mode'])

    print('[La nuit]')
    with Appli(vue='pomo', depart=(2027, 1, 4, 22, 10)) as a:
        for _ in range(3):
            pomodoro(a)
        a.clic('#p-skip')
        a.passe(20 * 60)
        a.recharge()
        a.va('pomo')
        s = pomodoro(a)
        r.check('serie commencee avant minuit : le 4e donne bien la pause longue',
                a.b.ev('new Date().getDate()') == 5 and s['mode'] == 'long',
                [a.b.ev('new Date().toString()'), s['mode']])

    print('[Autres reglages]')
    with Appli(vue='pomo', extra=met(pomo_settings={'every': 2, 'a': 25})) as a:
        r.check('tous les 2 : ecrit', serie(a) == 'Pomodoro 1 sur 2', serie(a))
        suite = [pomodoro(a)['mode'] for _ in range(4)]
        r.check('tous les 2 : une sur deux', suite == ['short', 'long', 'short', 'long'], suite)
        a.clic('#p-skip')
        a.clic('#pomo-view [data-pr="b"]')
        r.check('50 / 15 : c\'est dit clairement', serie(a) ==
                '50 min de focus, puis 15 min de pause', serie(a))
        s = pomodoro(a)
        r.check('50 / 15 : 15 minutes chaque fois', s['mode'] == 'long' and
                s['dur'] == LONGUE and serie(a) == '15 min de pause, puis 50 min de focus',
                [s, serie(a)])
    with Appli(vue='pomo', extra=met(pomo_settings={'every': 1})) as a:
        r.check('tous les 1 : une phrase simple', serie(a) ==
                'Pause longue après chaque pomodoro', serie(a))
        r.check('... et c\'est vrai', pomodoro(a)['mode'] == 'long')
    with Appli(vue='pomo', extra=met(
            pomo_settings={'every': 2},
            pomo_tasks=[{'id': 'x1', 'txt': 'Dissertation', 'est': 3, 'done': 0}])) as a:
        # 25 + 5 + 25 + 15 + 25 = 95 minutes
        r.check('la fin estimee suit la serie', '16:35' in a.t('.pomo-foot'), a.t('.pomo-foot'))
    with Appli(vue='pomo', lang='en') as a:
        r.check('en anglais', serie(a) == 'Pomodoro 1 of 4', serie(a))
        pomodoro(a)
        r.check('en anglais, pendant la pause', serie(a) ==
                'Long break in 3 pomodoros', serie(a))

# ==========================================================================
if partie(2):
    print('[PC : la croix rouge met le focus en pause]')
    with Appli(vue='pomo') as a:
        a.clic('#p-toggle')
        a.passe(600)
        a.b.wait(0.5)
        a.croix(30 * 60)
        s = a.etat
        a.ouvre(vue='home')
        s = a.etat
        r.check('rouvert 30 minutes plus tard : en pause, avec ce qui restait',
                s['run'] is False and s['mode'] == 'focus' and 880 < s['rem'] <= 900, s)
        r.check('rien n\'est compte, rien n\'a sonne', not a.stats and a.sonneries() == 0,
                [a.stats, a.sonneries()])
        m = a.message('en pause')
        r.check('le message dit pourquoi, et ce qu\'il reste', m.startswith(
            'Focus mis en pause quand tu as fermé l\'appli. Encore 15 min.') and
            'Reprendre' in m, m)
        a.b.shot('v1140-2-reprendre')
        r.check('l\'accueil le montre aussi', a.t('#hm-pm-slot') ==
                'Focus en pause Encore 15 min Reprendre', a.t('#hm-pm-slot'))
        a.clic('.jd-toast button')
        s = a.etat
        r.check('« Reprendre » : il repart de la', s['run'] and 880 < s['rem'] <= 900, s)
        a.b.wait(0.3)
        r.check('l\'accueil ne le montre plus', a.t('#hm-pm-slot') == '', a.t('#hm-pm-slot'))
        s = finit(a)
        r.check('jusqu\'au bout : un pomodoro entier, une seule fois', s['mode'] == 'short' and
                a.stats['sessions'] == 1 and a.stats['totalMinutes'] == 25, a.stats)

        print('[Ce qui n\'est pas une fermeture]')
        a.va('pomo')
        a.clic('#p-skip')
        a.clic('#p-toggle')
        a.passe(60)
        a.b.wait(0.4)
        fin = a.etat['endAt']
        a.recharge()
        r.check('page rechargee : il continue', a.etat['run'] and a.etat['endAt'] == fin, a.etat)
        a.va('settings')
        lien = a.b.ev("(function(){var l=document.createElement('a');l.href='tuto.html?lang=fr';"
                      "l.id='__l';document.body.appendChild(l);l.click();return true;})()")
        a.b.wait(1.2)
        a.passe(240)
        a.b.ev('history.back();true')
        a.b.wait(1)
        a.pret()
        r.check('4 minutes sur le tuto, puis retour : il a continue', lien and
                a.etat['run'] and a.etat['endAt'] == fin, a.etat)
        deux = a.b
        a.ouvre(vue='home')
        a.b.wait(0.6)
        a.croix(120)
        a.b = deux
        deux.wait(0.8)
        r.check('une fenetre fermee, une autre ouverte : il continue', a.etat['run'] and
                a.etat['endAt'] == fin, a.etat)
        a.ouvre(vue='home')
        r.check('... et une nouvelle fenetre le voit tourner', a.etat['run'] and
                a.etat['endAt'] == fin, a.etat)

    print('[La pause, elle, s\'ecoule pour de vrai]')
    with Appli(vue='pomo') as a:
        pomodoro(a)
        a.clic('#p-toggle')
        a.passe(60)
        a.b.wait(0.4)
        fin = a.etat['endAt']
        a.croix(60)
        a.ouvre(vue='pomo')
        s = a.etat
        r.check('fermee une minute pendant la pause : elle a continue', s['run'] and
                s['mode'] == 'short' and s['endAt'] == fin, s)
        n = a.sonneries()
        a.croix(3600)
        a.ouvre(vue='pomo')
        s = a.etat
        r.check('fermee une heure : un focus pret, qui attend', s['mode'] == 'focus' and
                not s['run'] and s['rem'] == FOCUS and a.sonneries() == n, [s, a.sonneries(), n])

    print('[Tres longtemps apres]')
    with Appli(vue='pomo') as a:
        a.clic('#p-toggle')
        a.passe(720)
        a.b.wait(0.4)
        a.croix(20 * 3600)
        a.ouvre(vue='home')
        s = a.etat
        r.check('le lendemain : focus entier, et ses 12 minutes comptent pour la veille',
                s['rem'] == FOCUS and not s['run'] and
                a.stats.get('minByDay') == {'2027-01-04': 12} and not a.stats['sessions'],
                [s, a.stats.get('minByDay')])
        r.check('... c\'est dit', '12 min gardées' in a.message('gardées'), a.message())

    print('[PC eteint sans fermer l\'appli]')
    with Appli(vue='pomo') as a:
        a.clic('#p-toggle')
        a.passe(300)
        a.b.wait(0.6)
        # aucune trace de fermeture : comme une coupure de courant
        a.nav.ev("window.__vu=localStorage.getItem('justdo-pomo-vu');true")
        a.croix(3600)
        a.nav.ev("localStorage.setItem('justdo-pomo-vu',window.__vu);true")
        a.ouvre(vue='home')
        s = a.etat
        r.check('en pause a la derniere fois ou l\'appli etait ouverte', not s['run'] and
                1180 < s['rem'] <= 1200, s)

    print('[« Juste 5 minutes »]')
    with Appli(vue='pomo') as a:
        a.clic('#p-mini')
        a.passe(120)
        a.b.wait(0.4)
        a.croix(900)
        a.ouvre(vue='pomo')
        s = a.etat
        r.check('ferme pendant les 5 minutes : il en reste 3', s['mini'] == 1 and
                not s['run'] and 175 < s['rem'] <= 180, s)
        a.clic('#p-toggle')
        a.passe(181)
        r.check('... puis « Tu continues ? »', a.b.until(
            "JSON.parse(localStorage.getItem('justdo-pomo-state')).mini===2", 5))

# ==========================================================================
if partie(3):
    print('[Telephone : il continue, meme ferme]')
    with Appli(tel=True, vue='pomo') as a:
        a.clic('#p-toggle')
        a.croix(600)
        a.ouvre(vue='home')
        r.check('rouvert 10 minutes plus tard : il tourne toujours', a.etat['run'] and
                a.etat['mode'] == 'focus', a.etat)
        a.croix(3600)
        a.ouvre(vue='home')
        r.check('fini pendant l\'absence : le pomodoro compte', a.stats.get('sessions') == 1 and
                a.stats['totalMinutes'] == 25, a.stats)
        r.check('... et c\'est dit', '25 min comptées' in a.message('comptées'), a.message())

    print('[Deux fenetres ouvertes : un seul minuteur]')
    with Appli(vue='pomo') as a:
        a.clic('#p-toggle')
        un, deux = a.b, a.ouvre(vue='pomo')
        a.passe(300)
        un.wait(0.5)
        click(un, '#p-toggle')
        deux.wait(0.5)
        r.check('mis en pause dans l\'une : l\'autre suit', nb(text(
            deux, '#p-toggle')).lower() == 'reprendre' and text(deux, '#pt') == text(un, '#pt'),
            [text(deux, '#p-toggle'), text(deux, '#pt'), text(un, '#pt')])
        click(deux, '#p-toggle')
        un.wait(0.5)
        r.check('repris dans l\'autre : la premiere suit aussi', nb(text(
            un, '#p-toggle')).lower() == 'pause', text(un, '#p-toggle'))
        a.passe(1201)
        deux.wait(4)
        r.check('au bout : un seul pomodoro, une seule sonnerie', a.stats.get(
            'sessions') == 1 and a.stats['totalMinutes'] == 25 and a.sonneries() == 1 and
            a.etat['doneCount'] == 1, [a.stats.get('sessions'), a.stats.get('totalMinutes'),
                                       a.sonneries(), a.etat['doneCount']])
        r.check('les deux montrent la pause', text(un, '#pt') == text(deux, '#pt') == '05:00',
                [text(un, '#pt'), text(deux, '#pt')])
        a.clic('#p-skip')
        a.clic('#p-toggle')
        a.croix(1501)
        a.b = un
        un.wait(4)
        r.check('celle qui l\'a lance est fermee : l\'autre le termine', a.stats[
            'sessions'] == 2 and a.stats['totalMinutes'] == 50, a.stats['totalMinutes'])

    print('[Deux fenetres ouvertes : une seule liste de taches]')
    with Appli(vue='pomo') as a:
        un, deux = a.b, a.ouvre(vue='pomo')
        LISTE = "JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]').map(x=>x.txt).sort()"
        un.ev("pomoFocus({title:'Maths'});true")
        r.check('ajoutee dans l\'une : l\'autre la montre', deux.until(
            "/Maths/.test(document.querySelector('#pomo-view').innerText)", 5), text(deux, '#pomo-view')[:200])
        deux.ev("pomoFocus({title:'Anglais'});true")
        deux.wait(0.4)
        r.check('une autre ajoutee la-bas : la premiere n\'est pas perdue', un.ev(LISTE) == ['Anglais', 'Maths'], un.ev(LISTE))

    print('[Le serveur ne previent pas pour un focus en pause]')
    push = ("localStorage.setItem('__perm','granted');localStorage.setItem('__sub','1');" +
            met(notif={'on': True, 'endpoint': 'https://fcm.googleapis.com/fcm/send/essai-123',
                       'at': 4102444800000}))
    with Appli(vue='pomo', extra=push) as a:
        a.clic('#p-toggle', 0.6)
        t = lignes(a.b, 'push_timer')
        r.check('focus lance : la fin est annoncee au serveur', len(t) >= 1 and
                t[-1]['p_end'] and t[-1]['p_kind'] == 'focus', t)
        # quittee sans fermer l'onglet : ses envois restent lisibles
        a.b.goto(a.url.replace('index.html', 'confidentialite.html'))
        t = lignes(a.b, 'push_timer')
        r.check('appli quittee : le rappel prevu est annule', t[-1]['p_end'] is None, t)
        n = len(t)
        a.b.goto(a.url)
        a.pret()
        r.check('de retour tout de suite dans le meme onglet : il a continue, et la fin '
                'est de nouveau prevue', a.etat['run'] and
                [x['p_end'] for x in lignes(a.b, 'push_timer')[n:]][-1:] and
                lignes(a.b, 'push_timer')[-1]['p_end'], lignes(a.b, 'push_timer')[n:])
        a.passe(1501)
        a.b.until("JSON.parse(localStorage.getItem('justdo-pomo-state')).mode==='short'", 5)
        a.va('pomo')
        a.clic('#p-toggle', 0.6)
        a.b.goto(a.url.replace('index.html', 'confidentialite.html'))
        t = lignes(a.b, 'push_timer')
        r.check('pendant une pause, la fin de la pause reste annoncee', t[-1]['p_end'] and
                t[-1]['p_kind'] == 'brk', t[-2:])

# ==========================================================================
if partie(4):
    print('[Le temps de pause, a part]')
    with Appli(vue='pomo') as a:
        pomodoro(a)
        pts = a.b.ev('rangsInfo().points')
        r.check('avant la pause : comme d\'habitude', a.t('.pomo-day') ==
                'Aujourd\'hui : 25 min · 1 pomodoro', a.t('.pomo-day'))
        a.clic('#p-toggle')
        finit(a)
        r.check('pause finie : elle est comptee', a.stats.get('restByDay') ==
                {'2027-01-04': 5}, a.stats.get('restByDay'))
        r.check('... a part du focus, et sans points', a.stats['minByDay'] ==
                {'2027-01-04': 25} and a.b.ev('rangsInfo().points') == pts,
                [a.stats['minByDay'], pts])
        r.check('le jour le dit', a.t('.pomo-day') ==
                'Aujourd\'hui : 25 min de focus + 5 min de pause · 1 pomodoro', a.t('.pomo-day'))
        pomodoro(a)
        a.clic('#p-toggle')
        a.passe(190)
        a.b.wait(0.4)
        a.clic('#p-skip')
        r.check('pause passee au bout de 3 minutes : 3 minutes', a.stats['restByDay'] ==
                {'2027-01-04': 8}, a.stats['restByDay'])
        a.clic('#pomo-view [data-m="short"]')
        a.clic('#p-toggle')
        a.passe(130)
        a.b.wait(0.4)
        a.clic('#p-reset')
        a.clic('#pomo-view [data-m="focus"]')
        r.check('pause recommencee : les 2 minutes prises comptent, une seule fois',
                a.stats['restByDay'] == {'2027-01-04': 10}, a.stats['restByDay'])
        a.b.ev("pomoFocus({title:'Chimie',color:'#ff0000',est:1});true")
        a.b.wait(0.3)
        r.check('lancer un focus depuis le planning n\'ajoute rien', a.stats['restByDay'] ==
                {'2027-01-04': 10}, a.stats['restByDay'])
        finit(a)
        a.b.ev("document.querySelector('.ps-tbl').open=true;true")
        a.b.wait(0.3)
        r.check('statistiques : la pause du jour, et sa colonne', '+ 10 min de pause' in
                a.t('.ps-tiles') and a.tous('.ps-tbl th') == [
                    'Jour', 'Focus', 'Pause', 'Pomodoros'] and
                a.tous('.ps-tbl tr:last-child td')[1:] == ['1 h 15', '10 min', '3'],
                [a.t('.ps-tiles'), a.tous('.ps-tbl th'), a.tous('.ps-tbl tr:last-child td')])
        a.b.shot('v1140-3-pauses')

        print('[Deux appareils]')
        fus = a.b.ev("""(function(){
          var A=JSON.parse(localStorage.getItem('justdo-pomo-stats'));
          var B=JSON.parse(JSON.stringify(A)),id=Object.keys(B.dev)[0];
          B.dev={telephone1:{h:{'2027-01-04':1},m:{'2027-01-04':25},s:{},p:{'2027-01-04':7}}};
          B.dev.telephone1.p['2027-01-03']=4;
          var C=JSON.parse(JSON.stringify(A));delete C.dev[id].p;delete C.restByDay;
          var P=JustDoPomoStats;
          return [P.merge(A,B).restByDay,P.merge(B,A).restByDay,P.merge(P.merge(A,B),B).restByDay,
            P.merge(A,C).restByDay,P.merge(C,A).restByDay,P.merge(A,B).minByDay['2027-01-04']];
        })()""")
        deux = {'2027-01-04': 17, '2027-01-03': 4}
        r.check('les pauses des deux appareils s\'ajoutent, sans doublon', fus[0] == deux and
                fus[1] == deux and fus[2] == deux and fus[5] == 100, fus)
        r.check('une copie d\'une ancienne version n\'efface rien', fus[3] ==
                {'2027-01-04': 10} and fus[4] == {'2027-01-04': 10}, fus[3:5])

    print('[Une pause oubliee]')
    with Appli(vue='pomo') as a:
        pomodoro(a)
        a.clic('#p-toggle')
        a.croix(7200)
        a.ouvre(vue='pomo')
        r.check('fermee pendant la pause : 5 minutes, pas deux heures', a.stats.get(
            'restByDay') == {'2027-01-04': 5}, a.stats.get('restByDay'))

    print('[Progres reagit au survol, comme l\'accueil]')
    souris = """(function(){var e=document.querySelector(%s);e.scrollIntoView({block:'center'});
      var q=e.getBoundingClientRect();return [q.left+q.width/2,q.top+q.height/2];})()"""
    aspect = """(function(){var s=getComputedStyle(document.querySelector(%s));
      return [s.transform,s.borderColor,s.boxShadow];})()"""

    def survole(a, sel):
        """Aspect avant, puis avec la souris dessus."""
        a.b.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': 2, 'y': 2})
        x, y = a.b.ev(souris % J(sel))
        a.b.wait(0.5)
        avant = a.b.ev(aspect % J(sel))
        a.b.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})
        a.b.wait(0.6)
        return avant, a.b.ev(aspect % J(sel))

    voeu = met(voeu={'text': 'Finir ce que je commence', 'at': 1})
    with Appli(vue='prog', extra=voeu) as a:
        for sel, nom in (('.pg-serie', 'la serie'), ('.pg-rank', 'le rang'),
                         ('.pg-row', 'le bilan')):
            u, v = survole(a, sel)
            r.check('%s se souleve et s\'eclaire' % nom, u[0] == 'none' and v[0] ==
                    'matrix(1, 0, 0, 1, 0, -4)' and u[1] != v[1] and u[2] != v[2], [u, v])
        a.b.shot('v1140-4-survol')
        for sel, nom in (('.pg-voeu', 'le voeu'), ('.pg-card.sc', 'les succes')):
            u, v = survole(a, sel)
            r.check('%s s\'eclaire sans bouger (rien a toucher)' % nom, v[0] == 'none' and
                    u[1] != v[1], [u, v])
        u, v = survole(a, '.sc-more')
        r.check('« Voir les succes » aussi', u[1] != v[1], [u, v])
        a.b.ev("document.documentElement.classList.add('perf-mode');true")
        u, v = survole(a, '.pg-rank')
        r.check('Mode Performance : rien ne bouge', v[0] == 'none', v)
        hors = a.b.ev("""(function(){var L=[];
          [...document.styleSheets].forEach(function(f){[...f.cssRules].forEach(function(x){
            if(x.selectorText&&/\\.(pg-|sc-more)[^,]*:hover/.test(x.selectorText)&&
              !/perf-mode/.test(x.selectorText))L.push(x.selectorText);});});
          return L;})()""")
        r.check('au doigt : aucun survol qui reste colle (souris seulement)', hors == [], hors)


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
