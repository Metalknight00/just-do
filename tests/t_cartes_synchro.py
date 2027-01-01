# @postgres @parties-5
# Cartes de revision sur plusieurs appareils : l'app complete sur un PC et un
# telephone du meme compte, avec un vrai PostgreSQL a la place de Supabase.
# Partie 1 : comme une personne. 2 : hors ligne, coupures, pannes, limites.
# 3 : comptes, onglets, sauvegarde, cartes d'avant la synchro. 4 : la serie.
# 5 : chaque desaccord prevu, et beaucoup de cartes.
# Voir aussi t_cartes_hasard.py et t_cartes_sql.py.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import json
import os
import sys
import time
from cdp import Report
from outils import J, ROOT, URL, avance, click, fill, partie, sb_calls
from outils_cartes import errs, note
from outils_synchro import App, Appareil, Navigateur, Pont, session, tri

r = Report()
pont = Pont()

CAPITALES = [('Japon', 'Tokyo'), ('Italie', 'Rome'), ('Pérou', 'Lima'), ('Kenya', 'Nairobi'), ('Chili', 'Santiago')]


def memes(*apps):
    """Ils ont exactement la meme chose, et le serveur aussi."""
    uid = apps[0].b.ev('JustDoAuth.user().id')
    B = [tri(a.base('u:' + uid)) for a in apps]
    sans = {i: {k: v for k, v in x.items() if k != 'h'} for i, x in pont.lignes(uid, 'fc_cartes').items()}
    return all(b == B[0] for b in B) and pont.lignes(uid, 'fc_paquets') == B[0]['decks'] and \
        sans == B[0]['cards'] and sum(1 for x in pont.lignes(uid, 'fc_cartes').values() for k in x['h']
                                      if k[0] != '-') == len(B[0]['logs'])


# ==========================================================================
if partie(1):
    print('[Un PC, puis un telephone]')
    with App(pont, 'alice') as pc:
        r.check('compte sans cartes : ecran de depart, et « a jour »', 'Créer un paquet' in pc.t('#cartes-view') and
                pc.ligne() == 'À jour dans ton compte', pc.ligne())
        pc.clic('#cartes-view [data-a="nouveau"]')
        fill(pc.b, 'dialog [name="name"]', 'Capitales')
        fill(pc.b, 'dialog [name="subj"]', 'Géo')
        pc.valide()
        pc.clic('dialog [data-a="carte"]')
        for q, a in CAPITALES[:3]:
            fill(pc.b, 'dialog [name="q"]', q)
            fill(pc.b, 'dialog [name="a"]', a)
            pc.valide(0.2)
        pc.ferme()
        r.check('un paquet et 3 cartes crees : tout part tout seul', pc.calme() and len(pont.lignes(
            pont.compte('alice'), 'fc_cartes')) == 3 and pc.ligne() == 'À jour dans ton compte', pc.ligne())

        with App(pont, 'alice', tel=True, vue='home') as tel:
            r.check('telephone neuf : l\'accueil propose deja les 3 cartes', '3 cartes à réviser' in tel.t('.fcx-home'),
                    tel.t('.fcx-home'))
            tel.va('cartes')
            r.check('... et le paquet est la', 'Capitales' in tel.t('.fc-decks') and '3 cartes' in tel.t('.fc-decks') and 'Géo' in tel.t('.fct h4') and
                    memes(pc, tel), tel.t('.fc-decks'))
            tel.b.shot('cartes-synchro-tel')

            print('[Reviser sur le telephone]')
            tel.clic('#cartes-view [data-a="rev"]', 0.5)
            for g in (3, 1, 4):
                note(tel, g)
            tel.ferme()
            tel.b.wait(0.5)
            r.check('fin de revision : les reponses partent', tel.calme() and memes(tel), tel.etat())
            r.check('le PC les a en revenant sur l\'app', pc.retour() and memes(pc, tel) and
                    '3 réponses' in pc.t('.fc-fait'), pc.t('.fc-fait'))
            x = pc.js('return [...e.cards.values()].map(c=>[c.q,c.st,c.reps,e.jour.n]).sort();')
            r.check('... avec les memes dates de retour', [y[2] for y in x] == [1, 1, 1] and x[0][3] == 3, x)

            print('[Chacun de son cote]')
            pc.js("await D.corriger(e,par('Japon').id,'Japon','Tôkyô 東京 🗼');")
            tel.js("await D.supprimer(e,'cards',par('Italie').id,true);")
            tel.js("const k=par('Japon').k;await D.ajouter(e,k,[{q:'Cuba',a:'La Havane'}]);")
            pc.calme()
            tel.retour()
            pc.retour()
            tel.retour()
            x = pc.cartes()
            r.check('corrigee ici, supprimee et ajoutee la-bas : tout est reuni', x == {'Capitales': {
                'Japon': 'Tôkyô 東京 🗼', 'Pérou': 'Lima', 'Cuba': 'La Havane'}} and memes(pc, tel), x)

            print('[Ecrans ouverts]')
            tel.va('home')
            pc.js("await D.corriger(e,par('Cuba').id,'Cuba','La Havane !');")
            pc.calme()
            tel.minute()
            tel.va('cartes')
            tel.b.wait(0.3)
            tel.calme()
            r.check('ouvrir l\'onglet Cartes va chercher le nouveau', tel.cartes()['Capitales']['Cuba'] == 'La Havane !')
            pc.js("await D.corriger(e,par('Cuba').id,'Cuba','La Havane');")
            pc.calme()
            tel.retour()
            tel.clic('#cartes-view .fc-deck')
            pc.js("await D.ajouter(e,par('Japon').k,[{q:'Mali',a:'Bamako'}]);")
            pc.calme()
            tel.retour()
            r.check('la liste ouverte se met a jour', 'Mali' in tel.t('dialog .fc-cards') and '4 cartes' in
                    tel.t('dialog .fc-sous'), tel.t('dialog .fc-sous'))
            # la personne est en train d'ecrire : rien ne doit bouger
            tel.clic('dialog [data-a="carte"]')
            fill(tel.b, 'dialog [name="q"]', 'Fidji')
            pc.js("await D.ajouter(e,par('Japon').k,[{q:'Oman',a:'Mascate'}]);")
            pc.calme()
            tel.retour()
            r.check('une saisie en cours n\'est pas effacee', tel.b.ev(
                "document.querySelector('dialog [name=\"q\"]').value") == 'Fidji')
            fill(tel.b, 'dialog [name="a"]', 'Suva')
            tel.valide()
            tel.ferme()
            tel.calme()
            pc.retour()
            r.check('... et elle s\'enregistre avec le reste', len(pc.cartes()['Capitales']) == 6 and memes(pc, tel),
                    pc.cartes())

            print('[Revenir trop vite]')
            CUBA = "(async()=>{const e=await JustDoCartes.lire();return [...e.cards.values()].find(c=>c.q==='Cuba').a===%s;})()"
            tel.retour()
            pc.js("await D.corriger(e,par('Cuba').id,'Cuba','vite 1');")
            pc.calme()
            n = len(pont.appels)
            tel.passe(24000)             # il reste quelques secondes a attendre
            tel.revient()
            tel.b.wait(0.6)
            x = [len(pont.appels) - n, tel.b.ev(CUBA % J('vite 1'))]
            r.check('moins de 30 s apres un echange : pas de demande tout de suite', x == [0, False], x)
            x = [tel.b.until(CUBA % J('vite 1'), 8), tel.calme(), len(pont.appels) - n]
            r.check('... elle part a la fin des 30 s, une seule fois', x == [True, True, 1] and memes(pc, tel), x)
            tel.b.wait(2.5)
            r.check('... puis plus rien', len(pont.appels) - n == 1, len(pont.appels) - n)
            # le telephone dort : l'heure avance, l'horloge de la page non
            for nom, quoi, sec in (('le telephone a dormi 8 h', 'vite 2', 28800), ('heure reculee d\'une heure', 'vite 3', -3600)):
                tel.retour()
                pc.js("await D.corriger(e,par('Cuba').id,'Cuba',%s);" % J(quoi))
                pc.calme()
                n = len(pont.appels)
                avance(tel.b, sec)
                tel.revient()
                x = [tel.b.until(CUBA % J(quoi), 1.5), tel.calme(), len(pont.appels) - n]
                avance(tel.b, -sec)
                r.check(nom + ' : la demande part des le retour', x == [True, True, 1] and memes(pc, tel), x)

            print('[Changement pendant une revision]')
            tel.js("await D.options(e,{neuves:20});")
            tel.clic('#cartes-view [data-a="rev"]', 0.5)
            une = tel.t('.fc-qq')
            # l'ordre : la carte montree, puis les suivantes ; le PC corrige toutes les autres
            pc.js("for(const c of [...e.cards.values()]) if(c.q!==%s&&!c.del) await D.corriger(e,c.id,c.q,"
                  "'corrigée');" % J(une))
            pc.calme()
            tel.retour()
            r.check('la carte en cours reste a l\'ecran', tel.t('.fc-qq') == une, une)
            note(tel, 3)
            deux = tel.t('.fc-qq')
            tel.b.key(' ', 'Space', 32)
            tel.b.wait(0.4)
            r.check('... la suivante est deja a jour', deux != une and tel.t('.fc-aa') == 'corrigée', [deux, tel.t('.fc-aa')])
            # la meme carte notee sur le PC pendant qu'elle est montree ici
            pc.js("await D.repondre(e,par(%s).id,2,t,5000);" % J(deux))
            pc.calme()
            n = tel.js('return e.jour.n;')
            tel.retour()
            tel.b.key('3', 'Digit3', 51)
            tel.b.wait(0.6)
            r.check('... deja notee ailleurs : dit clairement, et pas comptee deux fois', 'changer ailleurs' in
                    tel.t('dialog .fc-msg') and tel.js('return e.jour.n;') == n + 1 and tel.t('.fc-qq') != deux,
                    [tel.t('dialog .fc-msg'), n, tel.js('return e.jour.n;')])
            tel.ferme()
            tel.calme()

            print('[Supprimer un paquet]')
            pc.retour()
            pc.clic('#cartes-view .fc-deck')
            pc.clic('dialog [data-a="edit"]')
            pc.clic('dialog.fc-form [data-a="del"]', 0.6)
            pc.calme()
            tel.retour()
            r.check('supprime sur le PC : parti du telephone', tel.cartes() == {} and 'Créer un paquet' in
                    tel.t('#cartes-view'), tel.cartes())
            pc.clic('.jd-toast button', 0.4)
            pc.calme()
            tel.retour()
            r.check('« Annuler » : il revient, avec ses cartes', len(tel.cartes().get('Capitales', {})) == 6 and
                    memes(pc, tel), tel.cartes())
            r.check('aucune carte dans les donnees habituelles du compte', not any(
                'Tokyo' in (c['body'] or '') or 'Capitales' in (c['body'] or '') for a in (pc, tel) for c in sb_calls(a.b)),
                len(sb_calls(pc.b)))

# ==========================================================================
if partie(2):
    print('[Sans Internet]')
    BEA = pont.compte('bea')
    with App(pont, 'bea', tel=True) as tel:
        b = tel.b
        b.reload()                       # l'app est alors prete a s'ouvrir hors ligne
        tel.pret()
        b.until('!!navigator.serviceWorker.controller', 10)
        tel.va('cartes')
        tel.calme()
        tel.reseau(False)
        b.goto(URL)
        tel.pret()
        tel.va('cartes')
        tel.js("const p=await D.paquet(e,{name:'Avion'});await D.ajouter(e,p.id,[{q:'un',a:'1'},{q:'deux',a:'2'},"
               "{q:'trois',a:'3'}]);")
        tel.va('home')
        tel.va('cartes')
        tel.clic('#cartes-view [data-a="rev"]', 0.5)
        note(tel, 3)
        tel.ferme()
        ATTEND = "(e=>e.s==='net'&&e.n===4)(JustDoCartesSynchro.etat())"
        ok = b.until(ATTEND, 8)
        b.wait(0.6)
        r.check('hors ligne : tout marche, et l\'app dit ce qui attend', ok and tel.ligne() ==
                'Hors ligne : 4 changements attendent' and tel.js('return e.jour.n;') == 1, tel.ligne())
        b.shot('cartes-synchro-hors-ligne')
        b.goto(URL)
        tel.pret()
        tel.va('cartes')
        r.check('... encore la apres avoir relance l\'app', b.until(
            ATTEND, 8) and tel.ligne() == 'Hors ligne : 4 changements attendent' and
            pont.lignes(BEA, 'fc_cartes') == {}, tel.ligne())
        tel.reseau(True)
        r.check('Internet revient : tout part sans rien faire', tel.calme() and memes(tel) and len(
            pont.lignes(BEA, 'fc_cartes')) == 3 and tel.ligne() == 'À jour dans ton compte', tel.ligne())

        print('[Coupures]')
        n = len(pont.appels)
        pont.panne = lambda i, p: 'apres' if i == n else None
        tel.js("await D.repondre(e,par('deux').id,3,t,4000);")
        b.until("JustDoCartesSynchro.etat().s!=='cours'", 10)
        s1, sur = tel.etat()['s'], len(pont.lignes(BEA, 'fc_cartes')['%s' % tel.js("return par('deux').id;")]['h'])
        tel.b.ev('JustDoCartesSynchro.maintenant();true')
        x = tel.calme()
        r.check('reponse du serveur perdue : on renvoie, rien n\'est double', x and sur == 1 and memes(tel) and
                len(tel.base()['logs']) == 2 and [c[2] for c in pont.appels[n:n + 2]] == [200, 200], [s1, sur])
        pont.panne = lambda i, p: ('lent', 0.6)
        n = len(pont.appels)
        tel.js("await D.ajouter(e,par('un').k,[{q:'quatre',a:'4'},{q:'cinq',a:'5'}]);")
        while len(pont.appels) == n:
            b.wait(0.05)
        b.goto(URL)                      # l'app est fermee pendant l'envoi
        pont.panne = None
        tel.pret()
        tel.va('cartes')
        r.check('app fermee pendant l\'envoi : l\'ouverture suivante finit le travail', tel.calme() and memes(tel) and
                len(tel.cartes()['Avion']) == 5, tel.cartes())
        # on quitte l'app juste apres un changement : l'envoi part quand meme
        n = len(pont.appels)
        tel.js("await D.corriger(e,par('un').id,'un','un !');")
        b.ev("Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});"
             "document.dispatchEvent(new Event('visibilitychange'));true")
        b.wait(0.4)
        r.check('app quittee juste apres un changement : il part tout de suite', any(
            'un !' in json.dumps(c[1], ensure_ascii=False) for c in pont.appels[n:]), len(pont.appels) - n)
        b.ev("delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));true")
        tel.calme()

        print('[Serveur en panne]')
        pont.panne = lambda i, p: 500
        n = len(pont.appels)
        tel.js("await D.corriger(e,par('un').id,'un','1 bis');")
        b.until("JustDoCartesSynchro.etat().s==='panne'", 8)
        b.wait(3)
        r.check('dit clairement, sans insister aupres du serveur', 'ne répond pas' in tel.ligne() and
                'sur cet appareil' in tel.ligne() and len(pont.appels) - n <= 2, [tel.ligne(), len(pont.appels) - n])
        tel.clic('#cartes-view [data-a="rev"]', 0.5)
        note(tel, 3)
        tel.ferme()
        r.check('... et les cartes marchent', tel.js('return e.jour.n;') == 3)
        # refus que l'app ne connait pas : ce n'est la faute d'aucune carte
        pont.panne = lambda i, p: 400
        tel.clic('.fc-sync', 0.6)
        r.check('refus inconnu : aucune carte n\'est mise de cote', tel.etat()['s'] == 'panne' and
                tel.etat()['refus'] == 0 and tel.etat()['n'] == 2, tel.etat())
        pont.panne = lambda i, p: 404
        tel.clic('.fc-sync', 0.6)
        n = len(pont.appels)
        tel.js("await D.corriger(e,par('un').id,'un','1 ter');")
        b.wait(2.2)
        r.check('synchro pas installee sur le serveur : silence, et l\'app marche', tel.ligne() == '' and
                len(pont.appels) == n, [tel.ligne(), len(pont.appels) - n])
        pont.panne = None
        b.goto(URL)
        tel.pret()
        tel.va('cartes')
        r.check('le serveur remarche : tout est rattrape', tel.calme() and memes(tel) and
                tel.cartes()['Avion']['un'] == '1 ter')

        print('[Horloge fausse]')
        pont.ecart = 3600000
        tel.js("await D.corriger(e,par('un').id,'un','heure fausse');")
        b.until("JustDoCartesSynchro.etat().s==='horloge'", 8)
        r.check('une heure d\'ecart : rien n\'est melange, l\'app dit quoi faire', 'heure de cet appareil est fausse' in
                tel.ligne() and 'heure fausse' not in json.dumps(pont.lignes(BEA, 'fc_cartes'), ensure_ascii=False),
                tel.ligne())
        b.shot('cartes-synchro-horloge')
        pont.ecart = -540000
        tel.clic('.fc-sync', 0.2)
        r.check('heure reglee (9 min d\'ecart) : tout repart', tel.calme() and memes(tel))
        pont.ecart = 0

        print('[Une carte illisible pour le serveur]')
        tel.js("await D.ajouter(e,par('un').k,Array.from({length:9},(x,i)=>({q:'b'+i,a:'x'})));")
        # ecrit en cachette dans la base : l'app, elle, ne ferait jamais ca
        FORCE = ("new Promise((ok)=>{const q=indexedDB.open('justdo-cartes');q.onsuccess=()=>{const d=q.result,t=d."
                 "transaction('cards','readwrite'),s=t.objectStore('cards');s.getAll().onsuccess=(e)=>{e.target.result."
                 "filter(x=>%s.includes(x.q)).forEach(c=>{c.n=%s;s.put(c);});};t.oncomplete=()=>{d.close();ok(true);};};})")
        b.ev(FORCE % ("['b4','b5']", '5e9'))
        x = tel.calme()
        r.check('les autres partent, elles restent de cote', x and len(pont.lignes(BEA, 'fc_cartes')) == 12 and
                tel.ligne() == "À jour dans ton compte (2 cartes n'ont pas pu partir)" and tel.etat()['refus'] == 2,
                [tel.ligne(), len(pont.lignes(BEA, 'fc_cartes'))])
        b.ev(FORCE % ("['b5']", '50'))
        tel.clic('.fc-sync', 0.3)
        r.check('un appui reessaie : celle qui passe maintenant part', tel.calme() and tel.ligne() ==
                "À jour dans ton compte (1 carte n'a pas pu partir)" and len(pont.lignes(BEA, 'fc_cartes')) == 13,
                [tel.ligne(), len(pont.lignes(BEA, 'fc_cartes'))])
        tel.js("await D.corriger(e,par('b4').id,'b4','corrigée');")
        r.check('... corrigee, elle part', tel.calme() and tel.etat()['refus'] == 0 and memes(tel), tel.etat())

        print('[Compte plein]')
        pont.adm.q("update public.fc_comptes set octets=9998000 where user_id='%s'" % BEA)
        tel.js("await D.ajouter(e,par('un').k,Array.from({length:12},(x,i)=>({q:'g'+i,a:'z'.repeat(200)})));")
        b.until("JustDoCartesSynchro.etat().s==='complet'", 10)
        n1 = len(pont.lignes(BEA, 'fc_cartes'))
        r.check('ce qui tient encore passe, le reste attend sur l\'appareil', 'Plus de place' in tel.ligne() and
                n1 == 18 and len(tel.cartes()['Avion']) == 26, [tel.ligne(), n1])
        with App(pont, 'bea') as pc:
            pc.js("await D.corriger(e,par('deux').id,'deux','II');")
            pc.calme()
            tel.retour()
            b.wait(0.5)
            r.check('... et il recoit toujours les changements des autres', tel.cartes()['Avion']['deux'] == 'II')
            pont.adm.q("update public.fc_comptes set octets=5000 where user_id='%s'" % BEA)
            tel.clic('.fc-sync', 0.3)
            r.check('de la place a nouveau : un appui, et tout part', tel.calme() and pc.retour() and memes(tel, pc) and
                    len(pc.cartes()['Avion']) == 26, tel.ligne())

    print('[Petit ecran]')
    for lang in ('fr', 'en'):
        with App(pont, 'bea', tel=(320, 640), lang=lang) as tel:
            # l'ecran glisse encore en s'affichant : on mesure une fois arrive
            tel.b.until("!document.getAnimations().some(a=>a.animationName==='viewIn'&&a.playState==='running')", 8)
            x = tel.b.ev(
                "['cours','ok','net','panne','horloge','complet','appareil'].map(s=>{JustDoCartesSynchro.etat=()=>({s:s,n:"
                "1234,refus:2,vu:true});document.dispatchEvent(new CustomEvent('justdo:cartes-synchro'));const b=document"
                ".querySelector('#cartes-view .fc-sync'),q=b.getBoundingClientRect();return [b.textContent,q.left>=0&&"
                "q.right<=innerWidth&&b.scrollWidth<=b.clientWidth&&q.height>=36];})")
            tel.b.shot('cartes-synchro-320-' + lang)
            r.check('320 px, %s : chaque message tient' % lang, len({y[0] for y in x}) == 7 and all(y[1] for y in x) and
                    any(c in ''.join(y[0] for y in x) for c in 'éÀ') == (lang == 'fr'), x)

# ==========================================================================
if partie(3):
    print('[Sans compte]')
    with App(pont, None) as pg:
        b = pg.b
        n = len(pont.appels)
        r.check('invitation discrete', pg.ligne() == 'Connecte-toi pour avoir tes cartes sur tous tes appareils', pg.ligne())
        pg.paquet('A moi', [('x1', 'y1'), ('x2', 'y2')])
        b.wait(2)
        r.check('rien ne part sans compte', len(pont.appels) == n and len(pg.cartes()['A moi']) == 2)
        pg.clic('.fc-sync', 0.5)
        r.check('un appui ouvre la fenetre du compte', b.ev("!!document.querySelector('dialog[open] #acc-email')"))
        pg.ferme()

        def compte(nom):
            b.ev((session(pont, nom) if nom else "localStorage.removeItem('justdo-auth-session');") + 'true')
            pg.recharge()
            pg.va('cartes')
            if nom:
                pg.calme()

        print('[Plusieurs comptes sur le meme appareil]')
        compte('cleo')
        CLEO, DAN = pont.compte('cleo'), pont.compte('dan')
        r.check('connexion : les cartes de l\'appareil ne partent pas d\'office', pont.lignes(CLEO, 'fc_cartes') == {} and
                '2 cartes sur cet appareil' in pg.t('#cartes-view'), pg.t('#cartes-view')[:90])
        pg.clic('#cartes-view [data-a="adopter"]', 0.6)
        r.check('... rangees dans le compte : elles partent', pg.calme() and memes(pg) and
                len(pont.lignes(CLEO, 'fc_cartes')) == 2)
        compte('dan')
        r.check('un autre compte ne voit rien', pg.cartes() == {} and pont.lignes(DAN, 'fc_cartes') == {})
        pg.paquet('Secret de Dan', [('d', 'e')])
        pg.calme()
        compte('cleo')
        r.check('... et rien ne passe de l\'un a l\'autre', pg.cartes() == {'A moi': {'x1': 'y1', 'x2': 'y2'}} and
                len(pont.lignes(CLEO, 'fc_cartes')) == 2 and len(pont.lignes(DAN, 'fc_cartes')) == 1)

        print('[Compte change pendant un echange]')
        with Navigateur() as nav:
            loin = Appareil(nav, pont, 'loin', CLEO)
            loin.js("const p=await D.paquet(e,{name:'Venu de loin'});await D.ajouter(e,p.id,[{q:'z',a:'z'}]);")
            loin.synchro()
        pont.panne = lambda i, p: ('lent', 1.2)
        n = len(pont.appels)
        pg.js("await D.ajouter(e,par('x1').k,[{q:'x3',a:'y3'}]);")
        while len(pont.appels) == n:
            b.wait(0.05)
        b.ev('justdoOpenAccount();true')
        b.wait(0.3)
        pg.clic('#acc-out', 0.3)
        pg.ferme()
        b.wait(1.5)
        pont.panne = None
        d = pg.base()
        r.check('deconnexion pendant la reponse : elle n\'est pas rangee ailleurs', pg.cartes() == {} and not [
            x for x in d['cards'] if x['q'] == 'z'] and pg.etat() is None, pg.cartes())
        compte('cleo')
        r.check('... au retour, tout y est', pg.cartes() == {'A moi': {'x1': 'y1', 'x2': 'y2', 'x3': 'y3'},
                                                             'Venu de loin': {'z': 'z'}} and memes(pg), pg.cartes())

        print('[Deux onglets du meme appareil]')
        deux = pg.onglet()
        n = len(pont.appels)
        deux.js("await D.ajouter(e,par('x1').k,[{q:'x4',a:'y4'}]);")
        b.wait(0.6)
        r.check('un changement dans l\'un se voit dans l\'autre', '4 cartes' in pg.t('.fc-decks'), pg.t('.fc-decks'))
        deux.calme()
        b.wait(2)
        env = [c for c in pont.appels[n:] if c[1].get('cartes')]
        r.check('... et n\'est envoye qu\'une fois', len(env) == 1 and memes(pg), len(env))
        # les deux en meme temps, sur le meme serveur lent
        pont.panne = lambda i, p: ('lent', 0.3)
        n = len(pont.appels)
        pg.js("await D.ajouter(e,par('x1').k,[{q:'x7',a:'y7'}]);")
        for a in (pg, deux):
            a.b.ev('JustDoCartesSynchro.maintenant();true')
        x = pg.calme() and deux.calme()
        env = [c for c in pont.appels[n:] if c[1].get('cartes')]
        pont.panne = None
        r.check('les deux a la fois : l\'un attend l\'autre', x and len(env) == 1 and memes(pg), len(env))
        pg.js("await D.supprimer(e,'cards',par('x7').id,true);")
        pg.calme()
        deux.b.call('Page.close')

        print('[Sauvegarde]')
        with App(pont, 'cleo', tel=True) as tel:
            f = pg.js("await D.corriger(e,par('x3').id,'x3','y3 ');return JSON.stringify(await D.exporter());")
            pg.js("await D.supprimer(e,'cards',par('x2').id,true);await D.corriger(e,par('x1').id,'x1','corrigé');")
            pg.calme()
            tel.retour()
            avant = tel.cartes()
            pg.js("await D.restaurer(D.verifier(JSON.parse(%s)),e.o);" % J(f))
            pg.calme()
            tel.retour()
            r.check('sauvegarde restauree : la carte supprimee revient partout, la correction reste', 'x2' not in
                    avant['A moi'] and tel.cartes()['A moi'] == {'x1': 'corrigé', 'x2': 'y2', 'x3': 'y3', 'x4': 'y4'} and
                    memes(pg, tel), tel.cartes())
            x = json.loads(f)
            r.check('le fichier ne contient rien de la synchro', '"env"' not in f and CLEO not in f and
                    'cleo' not in f and x['v'] == 1, sorted(x))

        print('[Compte supprime]')
        pont.panne = lambda i, p: ('lent', 0.8)
        n = len(pont.appels)
        pg.js("await D.ajouter(e,par('x1').k,[{q:'x5',a:'y5'}]);")
        while len(pont.appels) == n:
            b.wait(0.05)
        b.ev('justdoOpenAccount();true')
        b.wait(0.3)
        pg.clic('#acc-del', 0.3)
        fill(b, '#acc-del-in', 'SUPPRIMER')
        pont.adm.q("delete from auth.users where id='%s'" % CLEO)
        pg.clic('#acc-del-yes', 0.6)
        pg.ferme()
        b.wait(1.2)
        pont.panne = None
        d = pg.base()
        r.check('ses cartes restent sur l\'appareil, sans compte', len(pg.cartes()['A moi']) == 5 and
                {x['o'] for x in d['cards']} == {'local', 'u:' + DAN}, pg.cartes())
        r.check('... et le serveur n\'a plus rien de ce compte', pont.lignes(CLEO, 'fc_cartes') == {} and
                pont.moi(CLEO) is None)
        n = len(pont.appels)
        pg.js("await D.ajouter(e,par('x1').k,[{q:'x6',a:'y6'}]);")
        b.wait(2)
        r.check('... rien ne repart', len(pont.appels) == n)

    print('[Cartes d\'avant la synchro]')
    EVE = pont.compte('eve')
    with open(os.path.join(ROOT, 'tests', 'cartes_v1.json'), encoding='utf-8') as f:
        V1 = json.loads(f.read().replace('u:UID', 'u:' + EVE))
    # une vraie base de la phase 2, remise en place avant le premier lancement
    POSE = ("(async()=>{if(localStorage.getItem('__v1'))return;const V=%s;await new Promise((ok)=>{const q=indexedDB."
            "deleteDatabase('justdo-cartes');q.onsuccess=ok;});await new Promise((ok)=>{const q=indexedDB.open("
            "'justdo-cartes',1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('decks',{keyPath:['o','id']"
            "});d.createObjectStore('cards',{keyPath:['o','id']});const l=d.createObjectStore('logs',{keyPath:['o','id']"
            "});l.createIndex('ot',['o','t']);l.createIndex('oc',['o','c']);d.createObjectStore('meta',{keyPath:['o','k'"
            "]});Object.keys(V).forEach(s=>V[s].forEach(x=>q.transaction.objectStore(s).put(x)));};q.onsuccess=()=>{q."
            "result.close();ok();};});localStorage.setItem('__v1','1');return true;})()" % J(V1))
    with App(pont, None, vue=None) as pg:
        b = pg.b
        b.call('Page.navigate', {'url': URL.split('index')[0].rstrip('/') + '/manifest.json'})
        b.wait(0.5)
        x = [b.ev(POSE), b.ev("indexedDB.databases().then(L=>L.filter(x=>x.name==='justdo-cartes').map(x=>x.version))")]
        r.check('une base de la phase 2 est en place', x == [True, [1]], x)
        b.goto(URL)
        b.ev(session(pont, 'eve') + "localStorage.setItem('jd-cartes-jours',JSON.stringify({}));true")
        pg.recharge()
        pg.va('cartes')
        ok = pg.calme()
        d = pg.base('u:' + EVE)
        r.check('rien n\'est perdu', ok and pg.cartes() == {'Géo': {
            'Japon': 'Tokyo', 'Italie': 'Rome', 'Pérou': 'Lima', 'Mali': 'Bamako', 'Oman': 'Mascate',
            'Chili': 'Santiago'}} and [len(d[k]) for k in ('decks', 'cards', 'logs')] == [2, 8, 8], pg.cartes())
        A = {x['id']: x for x in V1['cards']}
        r.check('... dates de retour identiques', all(x[k] == A[x['id']][k] for x in d['cards'] for k in (
            'q', 'a', 'n', 'del', 'cr', 'ts', 'st', 'step', 's', 'd', 'due', 'last', 'reps', 'laps')) and
            all(x['tm'] == x['ts'] for x in d['cards']))
        A = {(x['c'], x['t']): x for x in V1['logs']}
        r.check('... historique identique, Pomodoro et reponse annulee compris', all(
            all(x[k] == A[x['c'], x['t']][k] for k in ('k', 'r', 'ms', 'j', 'wt', 'vus', 'av', 's', 'd', 'x')) and
            (x['f'] & 4) // 4 == A[x['c'], x['t']]['p'] and x['f'] & 1 == (0 if A[x['c'], x['t']]['av']['st'] else 1)
            for x in d['logs']) and len({x['id'] for x in d['logs']}) == 8)
        with App(pont, 'eve', tel=True) as tel:
            r.check('... et tout arrive sur un autre appareil', memes(pg, tel) and tel.js('return e.opts.neuves;') == 10,
                    tel.cartes())

# ==========================================================================
if partie(4):
    print('[La serie sur deux appareils]')
    S = "[D.jours(),window.JustDoSerie.get().count,D.serie(e,t).ms]"
    POINTS = 'window.rangsStats().points'
    with App(pont, 'fay') as pc, App(pont, 'fay', tel=True) as tel:
        pc.paquet('A', [('a%d' % i, 'x') for i in range(12)])
        pc.calme()
        tel.retour()
        pc.js("await D.options(e,{neuves:100});")
        pc.calme()
        tel.retour()
        points = pc.b.ev(POINTS)
        tel.js("for(const i of [0,1,2]) await D.repondre(e,par('a'+i).id,3,t+i,60000);")
        pc.js("await D.repondre(e,par('a3').id,3,t,60000);await D.repondre(e,par('a4').id,3,t+1,59000);")
        r.check('3 min sur le telephone, 1 min 59 sur le PC : chacun seul, non', pc.js('return %s;' % S) == [[], 0, 119000] and
                tel.js('return %s;' % S) == [[], 0, 180000], [pc.js('return %s;' % S), tel.js('return %s;' % S)])
        tel.calme()
        pc.calme()
        tel.retour()
        pc.retour()
        r.check('... reunis, 4 min 59 : toujours pas', pc.js('return %s;' % S) == [[], 0, 299000] ==
                tel.js('return %s;' % S), pc.js('return %s;' % S))
        tel.js("await D.repondre(e,par('a0').id,3,t,30000);")
        tel.calme()
        pc.retour()
        r.check('la meme carte encore une fois : 60 s au plus, sur les deux appareils',
                pc.js('return %s;' % S) == [[], 0, 299000], pc.js('return %s;' % S))
        pc.js("await D.repondre(e,par('a5').id,3,t,1000);")
        x = pc.js('return %s;' % S)
        pc.calme()
        tel.retour()
        y = tel.js('return %s;' % S)
        r.check('une seconde de plus : le jour compte, une fois, sur les deux', x == y == [['2027-01-04'], 1, 300000], [x, y])
        r.check('... l\'accueil du telephone le montre', tel.b.ev("window.JustDoSerie.get().todayOn") is True)
        x = [a.js('return D.annoncer();') for a in (pc, tel)]
        r.check('... la fete seulement la ou la seance finit', x == ['2027-01-04', ''], x)
        r.check('... aucun point', pc.b.ev(POINTS) == points == tel.b.ev(POINTS), points)
        tel.js("for(const i of [6,7,8,9]) await D.repondre(e,par('a'+i).id,3,t+i,60000);")
        tel.calme()
        pc.retour()
        r.check('4 minutes de plus : toujours un seul jour', pc.js('return %s;' % S)[:2] == [['2027-01-04'], 1] ==
                tel.js('return %s;' % S)[:2])
        r.check('le serveur a ce jour', pont.moi(pont.compte('fay'))['jours'] == ['2027-01-04'])

        print('[Chacun hors ligne toute la journee]')
        for a in (pc, tel):
            a.js('D.annoncer();')
            a.reseau(False)
            avance(a.b, 86400)
        tel.js("for(const i of [0,1,2]) await D.repondre(e,par('a'+i).id,3,t+i,60000);")
        pc.js("for(const i of [3,4]) await D.repondre(e,par('a'+i).id,3,t+i,60000);")
        for a in (pc, tel):
            avance(a.b, 86400)
            a.reseau(True)
            a.calme()
        pc.retour()
        tel.retour()
        x = [a.js('return %s;' % S)[:2] for a in (pc, tel)]
        r.check('retrouve deux jours plus tard : la journee d\'avant compte', x == [
            [['2027-01-04', '2027-01-05'], 2]] * 2, x)
        r.check('... sans fete en retard', not any(a.b.ev("!!document.querySelector('dialog[open]')") for a in (pc, tel)))

    print('[Aucun des deux n\'a fini seul, chacun hors ligne]')
    for nom, uid, n, ici, la, ms in (
            ('3 min ici, 2 min la-bas', 'ida', 9, '[0,1,2]', '[3,4]', [60000, 60000, 300000]),
            ('tout ce qui etait prevu, 1 min 30 ici et 40 s la-bas', 'jil', 4, '[0,1]', '[2,3]', [45000, 20000, 130000])):
        with App(pont, uid) as pc, App(pont, uid, tel=True) as tel:
            pc.paquet('A', [('a%d' % i, 'x') for i in range(n)])
            pc.calme()
            tel.retour()
            for a, L, t in ((pc, ici, ms[0]), (tel, la, ms[1])):
                a.reseau(False)
                a.js("for(const i of %s) await D.repondre(e,par('a'+i).id,4,t+i,%d);" % (L, t))
            seuls = [a.js('return %s;' % S)[0] for a in (pc, tel)]
            for a in (pc, tel):
                a.reseau(True)
                a.calme()
            pc.retour()
            tel.retour()
            x = [a.js('return [%s,D.annoncer()];' % S) for a in (pc, tel)]
            r.check(nom + ' : le jour compte partout, sans fete au hasard', seuls == [[], []] and x == [
                [[['2027-01-04'], 1, ms[2]], '']] * 2, [seuls, x])

    with App(pont, 'gil') as pc, App(pont, 'gil', tel=True) as tel:
        print('[Pomodoro, et tout ce qui etait prevu]')
        pc.paquet('B', [('b%d' % i, 'x') for i in range(6)])
        pc.calme()
        tel.retour()
        tel.js("for(const i of [0,1,2,3]) await D.repondre(e,par('b'+i).id,4,t+i,60000,true);")
        tel.calme()
        pc.retour()
        r.check('4 min pendant un Pomodoro du telephone : ne comptent pas non plus sur le PC',
                pc.js('return %s;' % S) == [[], 0, 0] and pc.js('return e.jour.n;') == 4, pc.js('return %s;' % S))
        pc.js("await D.repondre(e,par('b4').id,4,t,60000);")
        pc.calme()
        tel.retour()
        tel.js("await D.repondre(e,par('b5').id,4,t,59000);")
        tel.calme()
        pc.retour()
        r.check('tout est fait, mais 1 min 59 en tout : non', pc.js('return %s;' % S) == [[], 0, 119000])
        pc.js("await D.ajouter(e,par('b4').k,[{q:'b6',a:'x'},{q:'b7',a:'x'}]);")
        pc.calme()
        tel.retour()
        tel.js("await D.repondre(e,par('b6').id,4,t,1000);")
        tel.calme()
        pc.retour()
        r.check('2 min, il reste une carte : non', pc.js('return %s;' % S) == [[], 0, 120000])
        pc.js("await D.supprimer(e,'cards',par('b7').id,true);")
        pc.calme()
        tel.retour()
        x = [a.js('return %s;' % S)[0] for a in (pc, tel)]
        r.check('la supprimer ne valide pas la journee, ni ici ni la-bas', x == [[], []], x)
        pc.js("await D.ajouter(e,par('b4').k,[{q:'b8',a:'x'}]);")
        pc.calme()
        tel.retour()
        tel.js("await D.repondre(e,par('b8').id,4,t,1000);")
        tel.calme()
        pc.retour()
        x = [a.js('return %s;' % S)[0] for a in (pc, tel)]
        r.check('la derniere carte prevue est faite, 2 min a deux : oui, partout', x == [['2027-01-04']] * 2, x)

# ==========================================================================
if partie(5):
    print('[Chaque desaccord, un par un]')
    H = 1799060400000                    # lundi 4 janvier 2027, 15:00
    HEURE = 3600000
    # { paquet: { question: [reponse, notes (negatif : annulee), heure de la reponse qui fixe la suite] } }
    VUE = ("const r={};e.decks.forEach(p=>{if(!p.del)r[p.name+(p.ex?' + '+p.ex:'')]={};});for(const c of e.cards."
           "values()){const p=e.decks.get(c.k);if(c.del||!p||p.del)continue;const L=await D.historique(e,c.id);"
           "r[p.name+(p.ex?' + '+p.ex:'')][c.q]=[c.a,L.map(l=>l.x?-l.r:l.r),c.last?(c.last-%d)/%d:0];}return r;" % (H, HEURE))
    TEXTE = "await D.corriger(e,par('Japon').id,'Japon','%s');"
    NOTE = "await D.repondre(e,par('Japon').id,%d,t,5000);"
    RETIRE = "await D.supprimer(e,'cards',par('Japon').id,true);"
    RETIRE_P = "await D.supprimer(e,'decks',par('Japon').k,true);"
    AJOUTE = "await D.ajouter(e,par('Japon').k,[{q:'Cuba',a:'La Havane'}]);"
    ITALIE = {'Italie': ['Rome', [], 0]}
    # nom, sur le premier appareil a 16 h, sur le second a 17 h, resultat partout
    REGLES = [
        ('la meme carte revisee des deux cotes : les deux reponses restent, la derniere fixe la date',
         NOTE % 3, NOTE % 1, {'Géo': {'Japon': ['Tokyo', [3, 1], 2], **ITALIE}}),
        ('corrigee ici, revisee la-bas : les deux',
         TEXTE % 'Tôkyô', NOTE % 3, {'Géo': {'Japon': ['Tôkyô', [3], 2], **ITALIE}}),
        ('revisee ici, corrigee la-bas : les deux',
         NOTE % 3, TEXTE % 'Tôkyô', {'Géo': {'Japon': ['Tôkyô', [3], 1], **ITALIE}}),
        ('corrigee des deux cotes : le dernier texte',
         TEXTE % 'un', TEXTE % 'deux', {'Géo': {'Japon': ['deux', [], 0], **ITALIE}}),
        ('supprimee ici, corrigee plus tard la-bas : elle revient',
         RETIRE, TEXTE % 'Tôkyô', {'Géo': {'Japon': ['Tôkyô', [], 0], **ITALIE}}),
        ('corrigee ici, supprimee plus tard la-bas : elle part',
         TEXTE % 'Tôkyô', RETIRE, {'Géo': ITALIE}),
        ('supprimee ici, revisee plus tard la-bas : elle reste supprimee',
         RETIRE, NOTE % 3, {'Géo': ITALIE}),
        ('paquet supprime ici, carte ajoutee plus tard la-bas : il revient avec toutes ses cartes',
         RETIRE_P, AJOUTE, {'Géo': {'Japon': ['Tokyo', [], 0], 'Cuba': ['La Havane', [], 0], **ITALIE}}),
        ('paquet supprime ici, carte corrigee plus tard la-bas : il revient',
         RETIRE_P, TEXTE % 'Tôkyô', {'Géo': {'Japon': ['Tôkyô', [], 0], **ITALIE}}),
        ('carte ajoutee ici, paquet supprime plus tard la-bas : la derniere action gagne',
         AJOUTE, RETIRE_P, {}),
        ('paquet renomme ici, relie a un controle la-bas : les deux',
         "await D.paquet(e,{id:par('Japon').k,name:'Capitales'});", "await D.relier(e,'ex_geo',[par('Japon').k]);",
         {'Capitales + ex_geo': {'Japon': ['Tokyo', [], 0], **ITALIE}}),
        ('revisee ici, revisee puis annulee la-bas : elle sera redemandee, les deux reponses restent',
         NOTE % 3, "const l=await D.repondre(e,par('Japon').id,1,t-60000,5000);await D.annuler(e,l);",
         {'Géo': {'Japon': ['Tokyo', [3, -1], 0], **ITALIE}}),
        ('deux cartes revisees au meme instant : les deux reponses',
         "await D.repondre(e,par('Japon').id,3,%d,5000);" % (H + HEURE),
         "await D.repondre(e,par('Italie').id,2,%d,5000);" % (H + HEURE),
         {'Géo': {'Japon': ['Tokyo', [3], 1], 'Italie': ['Rome', [2], 1]}}),
        ('ajoutee des deux cotes : les deux',
         AJOUTE, "await D.ajouter(e,par('Japon').k,[{q:'Mali',a:'Bamako'}]);",
         {'Géo': {'Japon': ['Tokyo', [], 0], 'Cuba': ['La Havane', [], 0], 'Mali': ['Bamako', [], 0], **ITALIE}}),
        ('reglages changes des deux cotes : les derniers',
         "await D.options(e,{neuves:5});", "await D.options(e,{ret:0.95});", None),
    ]

    def pareils(uid, *A):
        """Les appareils ont la meme chose, et le serveur aussi."""
        B = [tri(x.base()) for x in A]
        sans = {i: {k: v for k, v in x.items() if k != 'h'} for i, x in pont.lignes(uid, 'fc_cartes').items()}
        return all(b == B[0] for b in B) and pont.lignes(uid, 'fc_paquets') == B[0]['decks'] and sans == B[0]['cards']

    with Navigateur() as nav:
        ici, la = Appareil(nav, pont, 'ici'), Appareil(nav, pont, 'la')
        for i, (nom, fait_ici, fait_la, attendu) in enumerate(REGLES):
            vus = []
            for ordre in ((ici, la, ici), (la, ici, la)):
                uid = pont.compte('regle-%d-%d' % (i, len(vus)))
                for x in (ici, la):
                    x.compte(uid)
                    x.heure(H)
                ici.js("const p=await D.paquet(e,{name:'Géo'});await D.ajouter(e,p.id,[{q:'Japon',a:'Tokyo'},"
                       "{q:'Italie',a:'Rome'}]);")
                ici.synchro()
                la.synchro()
                ici.heure(H + HEURE)
                ici.js(fait_ici)
                la.heure(H + 2 * HEURE)
                la.js(fait_la)
                for x in (ici, la):
                    x.heure(H + 3 * HEURE)
                for x in ordre:
                    x.synchro()
                vus.append([ici.js(VUE), la.js(VUE), pareils(uid, ici, la), ici.js('return e.opts;')])
            x = [v[0] for v in vus]
            ok = all(v[0] == v[1] and v[2] for v in vus) and x[0] == x[1]
            if attendu is not None:
                ok = ok and x[0] == attendu
            else:
                ok = ok and all([v[3][k] for k in ('neuves', 'ret')] == [20, 0.95] for v in vus)
            r.check(nom, ok, x[0] if ok else vus)

        print('[Horloges decalees, deux onglets]')
        uid = pont.compte('decale')
        for x in (ici, la):
            x.compte(uid)
            x.heure(H)
        ici.js("const p=await D.paquet(e,{name:'Géo'});await D.ajouter(e,p.id,[{q:'Japon',a:'Tokyo'}]);")
        ici.synchro()
        la.synchro()
        la.heure(H + 480000)             # cet appareil avance de 8 minutes
        la.js(TEXTE % 'Tôkyô')
        la.synchro()
        ici.heure(H + 1000)
        ici.synchro()
        ici.js(RETIRE_P)
        for x in (ici, la, ici):
            x.synchro()
        r.check('paquet supprime sur l\'appareil en retard : il ne revient pas', ici.js(VUE) == {} == la.js(VUE) and
                pareils(uid, ici, la), [ici.js(VUE), la.js(VUE)])
        # un onglet reste ouvert sur l'ancien ecran, l'autre supprime le paquet
        uid = pont.compte('onglets')
        ici.compte(uid)
        ici.heure(H)
        ici.js("const p=await D.paquet(e,{name:'Géo'});await D.ajouter(e,p.id,[{q:'Japon',a:'Tokyo'}]);")
        ici.synchro()
        bis = Appareil(nav, pont, 'ici', uid, H + 9000)
        bis.b.ev("D.lire().then(e=>{window.E=e;return true;})")
        ici.heure(H + 5000)
        ici.js(RETIRE_P)
        ici.synchro()
        bis.js("await D.ajouter(E,[...E.decks.keys()][0],[{q:'Cuba',a:'La Havane'}]);")
        bis.synchro()
        ici.relance()
        ici.synchro()
        x = ici.js(VUE)
        r.check('carte ajoutee depuis un onglet qui n\'avait pas vu la suppression : elle n\'est pas perdue', x == {
            'Géo': {'Japon': ['Tokyo', [], 0], 'Cuba': ['La Havane', [], 0]}} and pareils(uid, ici), x)
        bis.b.call('Page.close')

        print('[Serveur remis a une version d\'avant]')
        uid = pont.compte('retour')
        for x in (ici, la):
            x.compte(uid)
            x.heure(H)
        ici.js("const p=await D.paquet(e,{name:'Géo'});await D.ajouter(e,p.id,[{q:'Japon',a:'Tokyo'},{q:'Italie',a:"
               "'Rome'}]);await D.repondre(e,par('Japon').id,3,t,5000);await D.options(e,{neuves:5});")
        ici.synchro()
        la.synchro()
        vieux = pont.moi(uid)['rev']
        la.js(TEXTE % 'Tôkyô' + "await D.supprimer(e,'cards',par('Italie').id,true);" + AJOUTE)
        la.synchro()
        ici.synchro()
        # il a perdu ce qui a suivi, puis tout
        pont.adm.q("delete from public.fc_cartes where user_id='%s' and rev>%d; update public.fc_comptes set rev=%d "
                   "where user_id='%s'" % (uid, vieux, vieux, uid))
        ok = la.synchro()['s'] == 'ok' == ici.synchro()['s'] and pareils(uid, ici, la)
        pont.vide(uid)
        ici.js("await D.ajouter(e,par('Cuba').k,[{q:'Oman',a:'Mascate'}]);")
        ok = ok and ici.synchro()['s'] == 'ok' == la.synchro()['s'] and pareils(uid, ici, la)
        x = la.js(VUE)
        r.check('les appareils lui redonnent tout, une seule fois', ok and x == {'Géo': {
            'Japon': ['Tôkyô', [3], 0], 'Cuba': ['La Havane', [], 0], 'Oman': ['Mascate', [], 0]}} and
            pont.moi(uid)['opts']['neuves'] == 5, x)

        print('[Un gros compte]')
        GROS = pont.compte('gros')
        ici.compte(GROS)
        ici.heure(H)
        t0 = time.time()
        ici.js("for(let j=0;j<4;j++){const p=await D.paquet(e,{name:'Gros '+j});await D.ajouter(e,p.id,Array.from("
               "{length:2500},(x,i)=>({q:'question '+j+'-'+i+' '+'x'.repeat(40),a:'réponse '+i+' '+'y'.repeat(60)})));}"
               # 4000 cartes deja revisees 6 fois, ecrites comme repondre() les ecrit
               "const B=D.interne,L=[...e.cards.values()].slice(0,4000);await B.tx(['cards','logs'],'readwrite',(T)=>{"
               "L.forEach((c)=>{let s=c,u=t-90*864e5+Math.floor(Math.random()*1e9);for(let i=0;i<6;i++){const f=F.noter("
               "s,3,u,{ret:0.9});T.objectStore('logs').put({o:e.o,id:B.idLog(c.id,u),c:c.id,k:c.k,t:u,r:3,ms:7000+i,"
               "j:f.j,wt:f.ms,f:s.st?0:1,x:0,vus:f.vus,av:null,s:f.etat.s,d:f.etat.d});s=Object.assign({},s,f.etat,"
               "{tm:u});u=Math.min(t-1000,f.etat.due+1000);}T.objectStore('cards').put(Object.assign({},s,{env:B.jeton()"
               "}));});});")
        t1 = time.time()
        n = len(pont.appels)
        e = ici.synchro()
        t2 = time.time()
        env = [c for c in pont.appels[n:] if c[1].get('cartes')]
        r.check('10 000 cartes et 24 000 reponses envoyees', e['s'] == 'ok' and e['n'] == 0 and
                len(pont.lignes(GROS, 'fc_cartes')) == 10000 and t2 - t1 < 60, '%.0f s, %d envois' % (t2 - t1, len(env)))
        r.check('... par envois raisonnables', max(len(json.dumps(c[1], ensure_ascii=False).encode()) for c in env) < 400000
                and max(len(c[1]['cartes']) for c in env) <= 500,
                max(len(json.dumps(c[1], ensure_ascii=False).encode()) for c in env))
        la.compte(GROS)
        la.heure(H)
        t1 = time.time()
        e = la.synchro()
        t2 = time.time()
        r.check('... recues sur un appareil neuf', e['s'] == 'ok' and pareils(GROS, ici, la) and t2 - t1 < 60,
                '%.0f s' % (t2 - t1))
        r.check('... avec tout leur historique', len(la.base()['logs']) == len(ici.base()['logs']) >= 23000,
                len(la.base()['logs']))
        n = len(pont.appels)
        ici.js("await D.corriger(e,[...e.cards.keys()][77],'une','seule');")
        ici.synchro()
        x = [len(json.dumps(c[1], ensure_ascii=False).encode()) for c in pont.appels[n:]]
        r.check('ensuite, seule la carte changee part', len(x) == 1 and x[0] < 1500 and
                len(pont.appels[n][3]['cartes']) == 0, x)
        n = len(pont.appels)
        la.synchro()
        x = [len(json.dumps(c[3], ensure_ascii=False).encode()) for c in pont.appels[n:]]
        r.check('... et seule elle arrive', len(pont.appels[n][3]['cartes']) == 1 and max(x) < 2000 and
                pareils(GROS, ici, la), x)

    with App(pont, None, tel=True, vue='home') as tel:
        b = tel.b
        print('[Le meme gros compte dans l\'app, sur un telephone neuf]')
        b.ev(session(pont, 'gros') + 'true')
        tel.recharge()
        t0 = time.time()
        tel.va('cartes')
        # pendant que les cartes arrivent, l'app reste utilisable
        x = b.ev("(async()=>{let m=0,a=performance.now(),n=0;const f=JustDoCartesSynchro.etat;while(f().s!=='ok'&&"
                 "n<4000){await new Promise(k=>setTimeout(k,16));const z=performance.now();m=Math.max(m,z-a);a=z;n++;}"
                 "return [Math.round(m),n];})()")
        ok = tel.calme(60)
        r.check('les 10 000 cartes arrivent', ok and tel.b.until("!!document.querySelector('.fc-deck')", 10) and
                tel.js('return e.cards.size;') == 10000, '%.0f s' % (time.time() - t0))
        r.check('... sans bloquer l\'ecran plus d\'une seconde', x[0] < 1000, '%d ms au pire' % x[0])
        # sans l'emulation reseau, la page est sur le meme PC : on verifie surtout que rien n'est relu en boucle
        n = len(pont.appels)
        b.wait(3)
        r.check('... puis plus aucune demande', len(pont.appels) == n)
        t0 = time.time()
        tel.clic('#cartes-view [data-a="rev"]', 0)
        b.until("!!document.querySelector('.fc-rev[open] .fc-qq')", 10)
        x = time.time() - t0
        note(tel, 3)
        tel.ferme()
        r.check('reviser reste immediat', x < 2 and tel.calme() and tel.js('return e.jour.n;') >= 1, '%.1f s' % x)
        n = len(pont.appels)
        tel.js("await D.ajouter(e,[...e.decks.keys()][0],Array.from({length:3000},(x,i)=>({q:'collée '+i+' '+"
               "'x'.repeat(60),a:'réponse '+i+' '+'y'.repeat(90)})));")
        ok = tel.calme(40)
        x = [len(json.dumps(c[1], ensure_ascii=False).encode()) for c in pont.appels[n:]]
        r.check('une liste de 3 000 cartes collee : elle part en quelques envois', ok and len(x) <= 8 and
                max(x) < 400000 and len(pont.lignes(pont.compte('gros'), 'fc_cartes')) == 13000, x)

    print('[Le reste de l\'app]')
    # des donnees dans tous les coins de l'app : aucune ne doit bouger
    AUTRES = ("(()=>{const r={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!/^__sbmock|"
              "^jd-cartes-|^__/.test(k))r[k]=localStorage.getItem(k);}return r;})()")
    with App(pont, 'hal') as pg:
        b = pg.b
        pg.retour()
        # le classement envoie le score 8 s apres chaque lancement (classement.js)
        b.until("!!localStorage.getItem('justdo-amis-sync')", 12)
        b.wait(2)
        avant, appels = b.ev(AUTRES), len(sb_calls(b))
        pg.js("const p=await D.paquet(e,{name:'Test'});await D.ajouter(e,p.id,Array.from({length:9},(x,i)=>({q:'t'+i,"
              "a:'x'})));for(const i of [0,1,2,3,4]) await D.repondre(e,par('t'+i).id,3,t+i,9000);")
        pg.calme()
        with App(pont, 'hal', tel=True) as tel:
            tel.js("await D.supprimer(e,'cards',par('t0').id,true);await D.options(e,{neuves:7});"
                   "await D.repondre(e,par('t6').id,3,t,9000);")
            tel.calme()
        pg.retour()
        b.wait(3)
        apres = b.ev(AUTRES)
        r.check('synchroniser les cartes ne touche a aucune autre donnee', len(avant) > 5 and avant == apres and
                len(pg.cartes()['Test']) == 8,
                [len(avant)] + [[k, avant.get(k), apres.get(k)] for k in set(avant) | set(apres) if
                                avant.get(k) != apres.get(k)])
        x = [c for c in sb_calls(b)[appels:] if c['m'] != 'GET']
        r.check('... et n\'envoie rien au compte habituel', not x, x[:3])

pont.close()
sys.exit(1 if r.end(type('E', (), {'errors': [e for e in errs if 'Failed to load resource' not in e]})()) else 0)
