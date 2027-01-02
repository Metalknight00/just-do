# Mode Liste du Planifier (v1.8.0) : choix au premier lancement, ajout rapide
# (aujourd'hui, demain, plus tard), les 3 importantes, report au lendemain,
# lien avec le Pomodoro dans les deux sens, accueil, retour au planning,
# anglais, telephone.
import datetime
import sys
from cdp import Browser, Report
from outils import J, block_supabase, click, fill, has, plan, start, text

b = Browser(1280, 900)
r = Report()
AUJ = datetime.date.today()
DEMAIN = (AUJ + datetime.timedelta(days=1)).isoformat()
HIER = (AUJ - datetime.timedelta(days=1)).isoformat()
AUJ = AUJ.isoformat()
P = '#plan-view '


def ajoute(titre, quand=None):
    if quand:
        click(b, P + '[data-act="quickWhen"][data-v="%s"]' % quand)
    fill(b, P + '.pl-quick input[name="q"]', titre)
    b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
    b.wait(0.2)


def partie(cls):
    """Titres d'une partie de la liste."""
    return b.ev("Array.from(document.querySelectorAll('#plan-view .%s "
                ".pl-task-t')).map(function(e){return e.textContent;})" % cls)


def sur(titre, act):
    """Touche un bouton (coche, etoile, Focus, titre) de la ligne « titre »."""
    return b.ev("(function(t,a){var l=Array.from(document.querySelectorAll("
                "'#plan-view .pl-li')).find(function(e){return e.querySelector("
                "'.pl-task-t').textContent===t;});var x=l&&l.querySelector("
                "'[data-act=\"'+a+'\"]');if(!x) return false;x.click();"
                "return true;})(%s,%s)" % (J(titre), J(act)))


def tache(titre):
    p = plan(b)
    for k, l in list(p['agenda'].items()) + [('someday', p['someday'])]:
        for x in l:
            if x['title'] == titre:
                return k, x
    return None, None


try:
    block_supabase(b)
    start(b)
    print('[Premier lancement : liste ou planning ?]')
    click(b, '#nav-plan')
    b.wait(0.6)
    click(b, P + '[data-act="mode"][data-v="list"]')
    b.wait(0.4)
    r.check('la liste s\'ouvre', has(b, P + '.pl-quick') and
            plan(b)['mode'] == 'list')
    r.check('titre et menu : « Tâches pour aujourd\'hui »',
            text(b, '#page-title') == 'Tâches pour aujourd\'hui' and
            'Tâches pour aujourd\'hui' in text(b, '.nav-item[data-view="plan"]'))
    r.check('liste vide : pas encore de bandeau des rappels',
            not has(b, P + '.pl-rem-ban'))

    print('[Ajouter]')
    for t in ('Exercices de maths', 'Lire le chapitre 3', 'Appeler le stage',
              'Ranger le bureau'):
        ajoute(t)
    ajoute('Acheter un cahier', 'tomorrow')
    ajoute('Idée de projet NSI', 'later')
    ajoute('Regarder les facs', 'later')
    r.check('4 taches aujourd\'hui, dans l\'ordre', partie('pl-ltoday') == [
        'Exercices de maths', 'Lire le chapitre 3', 'Appeler le stage',
        'Ranger le bureau'], partie('pl-ltoday'))
    r.check('bandeau pour activer les rappels', has(b, P + '.pl-rem-ban'))
    r.check('demain et plus tard', partie('pl-ltomorrow') == ['Acheter un cahier']
            and sorted(partie('pl-llater')) == ['Idée de projet NSI',
                                                'Regarder les facs'])
    r.check('enregistre au bon jour', tache('Exercices de maths')[0] == AUJ and
            tache('Acheter un cahier')[0] == DEMAIN and
            tache('Idée de projet NSI')[0] == 'someday')
    fill(b, P + '.pl-quick input[name="q"]', '   ')
    b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
    b.wait(0.2)
    r.check('champ vide : rien n\'est ajoute', len(partie('pl-llater')) == 2)

    print('[Les 3 importantes]')
    for t in ('Exercices de maths', 'Lire le chapitre 3', 'Appeler le stage'):
        sur(t, 'lTop')
        b.wait(0.2)
    r.check('3 en haut', len(partie('pl-ltop')) == 3 and
            '0/3' in text(b, P + '.pl-ltop'), partie('pl-ltop'))
    sur('Ranger le bureau', 'lTop')
    b.wait(0.3)
    r.check('la 4e est refusee, avec un message', len(partie('pl-ltop')) == 3 and
            '3 au maximum' in text(b, '.jd-toast'), text(b, '.jd-toast'))
    sur('Exercices de maths', 'lTick')
    # la coche d'abord, puis la ligne glisse a sa nouvelle place
    b.until("(document.querySelector('#plan-view .pl-ring')||{}).innerText==='25%'", 3)
    r.check('cochee : 25 %, 1/4', text(b, P + '.pl-ring') == '25%' and
            '1/4' in text(b, P + '.pl-ltoday'), text(b, P + '.pl-ring'))
    b.wait(0.4)
    b.shot('liste-1')

    print('[Plus tard]')
    sur('Idée de projet NSI', 'sdEdit')
    b.wait(0.3)
    fill(b, 'dialog[open] input[name="date"]', DEMAIN)
    b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
    b.wait(0.3)
    r.check('avec une date : passe a ce jour', tache('Idée de projet NSI')[0] ==
            DEMAIN and 'Idée de projet NSI' in partie('pl-ltomorrow'))
    sur('Regarder les facs', 'sdEdit')
    b.wait(0.3)
    click(b, 'dialog[open] [data-x="del"]')
    b.wait(0.3)
    r.check('supprimee', tache('Regarder les facs')[0] is None)
    click(b, '.jd-toast button')
    b.wait(0.3)
    r.check('Annuler : elle revient', tache('Regarder les facs')[0] == 'someday')

    print('[Report au lendemain]')
    b.ev("""(function(h,a){var k='justdo-discipline-plan';
      var p=JSON.parse(localStorage.getItem(k));
      var i=p.agenda[a].findIndex(function(x){return x.title==='Ranger le bureau';});
      p.agenda[h]=p.agenda[a].splice(i,1);
      p.agenda[h].push({id:'fini',title:'Deja fait hier',done:true,start:null,end:null,cat:'prod'});
      p.agenda[h].push({id:'heure',title:'Dentiste hier',done:false,start:600,end:660,cat:'task'});
      localStorage.setItem(k,JSON.stringify(p));return true;})(%s,%s)"""
         % (J(HIER), J(AUJ)))
    b.reload()
    b.wait(0.6)
    b.ev("setView('plan');true")
    b.wait(0.4)
    r.check('toujours en mode Liste apres rechargement', has(b, P + '.pl-quick'))
    r.check('non faite hier : reportee a aujourd\'hui',
            tache('Ranger le bureau')[0] == AUJ and
            'reportée d\'hier' in text(b, P + '.pl-ltoday'),
            text(b, P + '.pl-ltoday'))
    r.check('faite, ou a heure fixe : elle reste a hier',
            tache('Deja fait hier')[0] == HIER and
            tache('Dentiste hier')[0] == HIER)

    print('[Accueil]')
    b.ev("setView('home');true")
    b.wait(0.4)
    sub = text(b, '#home-view .home-feat .home-sub')
    r.check('la prochaine importante et le compte', 'Lire le chapitre 3' in sub
            and '1/4' in sub, sub)

    print('[Pomodoro, dans les deux sens]')
    b.ev("setView('plan');true")
    b.wait(0.3)
    r.check('bouton Focus sur la tache', sur('Lire le chapitre 3', 'focus'))
    b.wait(0.5)
    st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")
    tk = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]')")
    r.check('le Pomodoro part avec elle', st.get('run') is True and
            [x['txt'] for x in tk] == ['Lire le chapitre 3'] and
            (tk[0].get('ref') or '').startswith(AUJ + '|'), tk)
    r.check('les autres taches du jour sont proposees', b.ev(
        "Array.from(document.querySelectorAll('.pomo-from-b')).map("
        "function(e){return e.textContent;}).join()") ==
        '+ Appeler le stage,+ Ranger le bureau',
        b.ev("(document.querySelector('.pomo-from')||{}).innerText"))
    click(b, '.pomo-from-b')
    b.wait(0.3)
    click(b, '#pomo-view .task .chk')
    b.wait(0.3)
    fait = [x['txt'] for x in b.ev(
        "JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]')")
        if x['checked']]
    r.check('cochee dans le Pomodoro = cochee dans la liste',
            len(fait) == 1 and tache(fait[0])[1]['done'], fait)
    b.ev("setView('plan');true")
    b.wait(0.3)
    autre = [t for t in ('Lire le chapitre 3', 'Appeler le stage')
             if t not in fait][0]
    sur(autre, 'lTick')
    b.wait(0.3)
    r.check('et l\'inverse', all(x['checked'] for x in b.ev(
        "JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]')")))
    b.ev("setView('pomo');document.querySelector('#p-toggle').click();true")
    b.wait(0.2)

    print('[Liste et planning]')
    b.ev("setView('plan');true")
    b.wait(0.3)
    click(b, P + '[data-act="mode"][data-v="plan"]')
    b.wait(0.4)
    r.check('Planning : ecran de depart (pas encore de semaine)',
            has(b, P + '.pl-sc-start') and
            text(b, '#page-title') == 'Planifier la discipline',
            text(b, '#page-title'))
    click(b, P + '[data-act="noclass"]')
    b.wait(0.3)
    click(b, P + '[data-act="generate"]')
    b.wait(0.7)
    r.check('les taches de la liste sont dans la journee',
            'Ranger le bureau' in text(b, '#plan-view'))
    click(b, P + '[data-act="mode"][data-v="list"]')
    b.wait(0.3)
    r.check('retour a la liste, rien de perdu', 'Ranger le bureau' in
            partie('pl-ltoday') and 'Regarder les facs' in partie('pl-llater'))

    print('[Telephone et anglais]')
    b.mobile(390, 844)
    b.ev("localStorage.setItem('justdo-lang','en');true")
    b.reload()
    b.wait(0.7)
    b.ev("setView('plan');true")
    b.wait(0.5)
    tx = text(b, '#plan-view')
    r.check('en anglais', all(x in tx for x in ('Top 3', 'Tomorrow', 'Later')) and
            'Export my day' in text(b, P + '.dj-menu'), tx[:160])
    r.check('390 px : rien ne deborde', b.ev(
        "document.documentElement.scrollWidth <= window.innerWidth"))
    b.shot('liste-2-tel')
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
