# @parties-6
# Cartes de revision (Focus > Cartes), phase 1 : FSRS-6 compare a la reference,
# paquets, revision a quatre notes, historique, imports, sauvegarde, plusieurs
# comptes sur le meme appareil, 2 000 cartes, hors connexion.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import json
import os
import sys
import tempfile
import time
from cdp import Browser, Report
from fsrs_reference import CARTES
from outils import (AVANCE, DEPART_FAIT, FETE_VUE, J, SB_URL, URL, avance, click,
                    fill, has, horloge_le, mock_supabase, partie, sb_calls, text)

r = Report()
errs = []
JOUR = 86400


def nb(s):
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


def session(n):
    return ("localStorage.setItem('justdo-auth-session',%s);" % J(J({
        'access_token': 'AT' + n, 'refresh_token': 'RT' + n,
        'user': {'id': 'u-' + n, 'email': n + '@example.invalid'},
        'pseudo': n, 'is_premium': False, 'sb': SB_URL})))


# faux navigateur sans boite de dialogue bloquante, messages notes
ALERTES = ("window.__dit=[];window.alert=function(x){window.__dit.push(x);};"
           "window.confirm=function(x){window.__dit.push(x);return true;};")
C = 'window.JustDoCartes'


# Aucun acces a Internet, dans tout le navigateur : block_supabase ne couvre que
# l'onglet principal, pas une fenetre ouverte en plus.
SANS_INTERNET = ('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , '
                 'EXCLUDE 127.0.0.1')


class Page:
    def __init__(self, lang='fr', extra='', tel=False, vue='cartes', w=1280, h=900):
        self.b = b = Browser(w, h, extra=(SANS_INTERNET,))
        mock_supabase(b)
        for src in (horloge_le('2027-01-04'), AVANCE, ALERTES):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        if tel:
            b.mobile(*(tel if isinstance(tel, tuple) else (390, 844)))
        b.goto(URL)
        b.ev("localStorage.setItem('justdo-lang',%s);localStorage.setItem("
             "'justdo-seen-version','9.9.9');%s%s;true" % (
                 J(lang), DEPART_FAIT + FETE_VUE, extra or '0'))
        self.recharge()
        if vue:
            self.va(vue)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.b.errors)
        self.b.close()

    def recharge(self):
        self.b.reload()
        self.pret()

    def pret(self):
        self.b.until("!!document.getElementById('rk-chip') && "
                     "!document.getElementById('boot')", 15)
        self.b.wait(0.3)

    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.until("!!document.querySelector('#cartes-view .fc') || %s!=='cartes'" % J(v), 8)
        self.b.wait(0.4)

    def clic(self, sel, t=0.35):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(t)

    def valide(self, t=0.4):
        self.b.ev("Array.from(document.querySelectorAll('dialog[open] form')).pop()"
                  ".requestSubmit();true")
        self.b.wait(t)

    def ferme(self):
        self.b.ev("Array.from(document.querySelectorAll('dialog[open]')).reverse()"
                  ".forEach(function(d){d.close();});true")
        self.b.wait(0.3)

    def t(self, sel):
        return nb(text(self.b, sel))

    def paquet(self, nom, cartes, vrac=None):
        """Cree un paquet et ses cartes directement dans la base."""
        id_ = self.b.ev(
            "(async()=>{const D=%s,e=await D.lire();const p=await D.paquet(e,{name:%s});"
            "const L=%s;await D.ajouter(e,p.id,L);return p.id;})()" % (
                C, J(nom), vrac or J([{'q': q, 'a': a} for q, a in cartes])))
        self.va('home')
        self.va('cartes')
        return id_

    def base(self, espace=None):
        """Tout ce que contient la base, par magasin."""
        d = self.b.ev(
            "new Promise((ok,ko)=>{const q=indexedDB.open('justdo-cartes');q.onupgradeneeded="
            "()=>q.transaction.abort();q.onerror=e=>{e.preventDefault();ok({});};q.onsuccess=()=>{const d=q.result,o={},n=Array.from(d.objectStoreNames);"
            "if(!n.length){d.close();ok({});return;}const t=d.transaction(n);n.forEach(s=>{t"
            ".objectStore(s).getAll().onsuccess=e=>{o[s]=e.target.result;};});t.oncomplete="
            "()=>{d.close();ok(o);};};})")
        if espace:
            d = {k: [x for x in v if x['o'] == espace] for k, v in d.items()}
        return d


def note(pg, g, attend=0.4):
    """Montre la reponse puis note de 1 a 4, au clavier."""
    b = pg.b
    b.key(' ', 'Space', 32)
    b.wait(0.35)
    avance(b, 1)
    b.key(str(g), 'Digit%d' % g, 48 + g)
    b.wait(attend)


# ==========================================================================
if partie(1):
    print('[FSRS-6 : pareil que la reference]')
    with Page() as pg:
        b = pg.b
        res = b.ev(
            "(function(L){var F=window.JustDoFSRS,o=[];L.forEach(function(x){var c={id:'c',st:0},"
            "l=[];x[1].forEach(function(s){var v=F.noter(c,s[0],s[1]*1000,{ret:x[0],ecart:false});"
            "c=Object.assign({id:'c'},v.etat);l.push([c.st,c.step,c.s,c.d,v.j,v.ms/1000]);});"
            "o.push(l);});return o;})(%s)" % J([[ret, [list(s[:2]) for s in L]] for ret, L in CARTES]))
        faux, n = [], 0
        for i, (ret, L) in enumerate(CARTES):
            for k, (g, t, st, step, s, d, jours, sec) in enumerate(L):
                a = res[i][k]
                n += 1
                if not (a[0] == st and a[1] == step and abs(a[2] - s) <= 1e-6 * max(1, s) and
                        abs(a[3] - d) < 1e-6 and a[4] == jours and a[5] == sec):
                    faux.append((i, k, a, (st, step, s, d, jours, sec)))
        r.check('%d reponses de 120 cartes : memes etats, memes delais' % n, n == 1680 and not faux,
                faux[:3] or '')
        m = b.ev(
            "(function(){var F=window.JustDoFSRS,t=Date.UTC(2022,10,29,12,30),c={id:'x',st:0},o=[],"
            "g=[3,3,3,3,3,3,1,1,3,3,3,3,3];g.forEach(function(k){var v=F.noter(c,k,t,{ret:.9,ecart:"
            "false});c=v.etat;o.push(v.j);t=c.due;});c={id:'x',st:0};t=Date.UTC(2022,10,29,12,30);"
            "[[1,0],[3,0],[3,1],[3,3],[3,8],[3,21]].forEach(function(x){t+=x[1]*864e5;c=F.noter(c,"
            "x[0],t,{ecart:false}).etat;});return [o,c.s,c.d];})()")
        r.check('les tests publies de la reference passent',
                m[0] == [0, 2, 11, 46, 163, 498, 0, 0, 2, 4, 7, 12, 21] and
                abs(m[1] - 53.62691) < 1e-4 and abs(m[2] - 6.3574867) < 1e-4, m)
        m = b.ev(
            "(function(){var F=window.JustDoFSRS,ko=0,v=new Set(),t=Date.now();for(var i=0;i<3000;i++)"
            "{var s=1+i/10,c={id:'c'+i,st:2,s:s,d:5,last:t-864e5*Math.round(s),due:t,reps:3,laps:0};"
            "var e=F.noter(c,3,t,{ecart:false}).j,a=F.noter(c,3,t,{}).j,b=F.bornesEcart(e);"
            "if(a<b[0]||a>b[1]||a!==F.noter(c,3,t,{}).j) ko++;v.add(a-e);}return [ko,v.size];})()")
        r.check('l\'ecart au hasard reste dans les bornes et ne change pas d\'un calcul a l\'autre',
                m[0] == 0 and m[1] > 10, m)
        m = b.ev(
            "(function(){var F=window.JustDoFSRS,d=function(j,h,m){return new Date(2027,0,j,h,m||0)."
            "getTime();};return [F.jour(d(5,3,59))===F.jour(d(4,22)),F.jour(d(5,4,1))===F.jour(d(4,22))+1,"
            "F.due({st:2,due:d(5,22)},d(5,8)),F.due({st:2,due:d(5,22)},d(5,3)),"
            "new Date(F.plusJours(new Date(2027,2,27,18).getTime(),1)).getHours()];})()")
        r.check('le jour change a 4 h, meme au changement d\'heure', m == [True, True, True, False, 18], m)
        m = b.ev("[0,5,NaN,'3',undefined].map(function(g){try{window.JustDoFSRS.noter({id:'c',st:0},g,"
                 "Date.now());return 1;}catch(e){return 0;}})")
        r.check('une note inconnue est refusee', m == [0] * 5, m)

        print('[Lire une liste]')

        def lit(s, sep=''):
            x = b.ev("(function(){var x=%s.analyser(%s,%s);return {L:x.L.map(function(c){return [c.q,"
                     "c.a];}),pb:x.pb.map(function(p){return [p.l,p.why];}),sep:x.sep};})()" % (
                         C, J(s), J(sep)))
            return x
        x = lit('Paris ; France\r\nRome;Italie ; Latium\n\n  \nBerlin; Allemagne')
        r.check('point-virgule, lignes vides, Windows', x['L'] == [
            ['Paris', 'France'], ['Rome', 'Italie ; Latium'], ['Berlin', 'Allemagne']] and not x['pb'], x)
        x = lit('sans rien\nok;oui\n;vide\nvide;\n' + 'q' * 2001 + ';a')
        r.check('lignes illisibles : numero et raison', x['L'] == [['ok', 'oui']] and x['pb'] == [
            [1, 'sep'], [3, 'q'], [4, 'a'], [5, 'long']], x)
        x = lit('#separator:tab\n#html:true\nH<sub>2</sub>O\t<b>eau</b><br>pure\ttag1\n'
                '"a ""b"" c"\t"l1\nl2"\nfin\tok<img src=x onerror="window.__xss=1">')
        r.check('export d\'Anki : en-tete, balises retirees, guillemets, sur plusieurs lignes',
                x['L'] == [['H2O', 'eau\npure'], ['a "b" c', 'l1\nl2'], ['fin', 'ok']], x)
        x = lit('"pas ferme;oui\nx;y\n"a" b;c')
        r.check('un guillemet jamais ferme ne mange pas la suite',
                ['x', 'y'] in x['L'] and len(x['L']) == 3, x)
        x = lit('chien::dog\nchat::cat')
        r.check('separateur devine (::)', x['sep'] == '::' and len(x['L']) == 2, x)
        x = lit('a,b\nc,d', ',')
        r.check('separateur choisi (virgule)', x['L'] == [['a', 'b'], ['c', 'd']], x)
        x = b.ev("(function(){var s='\"a'.repeat(400000),t=performance.now(),x=%s.analyser(s);"
                 "var y=%s.analyser('x'.repeat(9e6));return [performance.now()-t,x.L.length,y.trop];})()"
                 % (C, C))
        r.check('texte piege ou trop gros : pas de blocage', x[0] < 3000 and x[2] is True, x)
        r.check('aucun code du fichier n\'est execute', not b.ev('window.__xss'))

# ==========================================================================
if partie(2):
    print('[Ecrans, sur ordinateur]')
    with Page(vue='pomo') as pg:
        b = pg.b
        r.check('Focus : Pomodoro, Cartes, Methodes', b.ev(
            "Array.from(document.querySelectorAll('#focus-sw button')).map(function(x){return "
            "x.dataset.fs;})") == ['pomo', 'cartes', 'meth'] and 'Cartes' in pg.t('#focus-sw'),
            pg.t('#focus-sw'))
        pg.clic('#focus-sw [data-fs="cartes"]', 0.6)
        r.check('accueil vide : une phrase et deux boutons', 'Créer un paquet' in pg.t('#cartes-view') and
                'Coller une liste' in pg.t('#cartes-view'))
        b.shot('cartes-pc-vide')
        pg.clic('#cartes-view [data-a="nouveau"]')
        pg.valide()
        r.check('paquet sans nom : refuse', has(b, 'dialog[open] [name="name"]'))
        fill(b, 'dialog[open] [name="name"]', 'Capitales <b>')
        fill(b, 'dialog[open] [name="subj"]', 'Géo')
        pg.valide(0.6)
        r.check('le paquet s\'ouvre, son nom n\'est pas lu comme du code',
                pg.t('dialog[open] h3') == 'Capitales <b>', pg.t('dialog[open] h3'))
        pg.clic('dialog[open] [data-a="carte"]')
        for q, a in (('France', 'Paris'), ('Japon', 'Tokyo'), ('Italie', 'Rome')):
            fill(b, '.fc-form [name="q"]', q)
            fill(b, '.fc-form [name="a"]', a)
            pg.valide()
        r.check('trois cartes a la suite, la fenetre reste ouverte',
                b.ev("document.querySelector('.fc-form [name=q]').value===''") and
                'Carte ajoutée' in pg.t('.fc-note'))
        fill(b, '.fc-form [name="q"]', ' japon'.replace('j', 'J'))
        fill(b, '.fc-form [name="a"]', 'Kyoto')
        pg.valide()
        r.check('question deja la : on previent', 'déjà dans le paquet' in pg.t('.fc-note') and
                len(pg.base()['cards']) == 3, pg.t('.fc-note'))
        b.ev("document.querySelector('.fc-form').close();true")
        b.wait(0.3)
        r.check('le paquet liste ses cartes', pg.t('.fc-cards').count('nouvelle') == 3, pg.t('.fc-cards'))
        b.shot('cartes-pc-paquet')
        fill(b, '.fc-q', 'tok')
        b.wait(0.2)
        r.check('recherche dans les reponses', b.ev("document.querySelectorAll('.fc-cards button').length")
                == 1 and 'Japon' in pg.t('.fc-cards'))
        fill(b, '.fc-q', '')
        pg.clic('dialog[open] [data-a="rev"]', 0.6)
        r.check('revision : la question seule', pg.t('.fc-qq') == 'France' and not has(b, '.fc-aa'))
        b.key('3', 'Digit3', 51)
        b.wait(0.2)
        r.check('impossible de noter avant de voir la reponse', not pg.base()['logs'])
        b.key(' ', 'Space', 32)
        b.wait(0.4)
        g = pg.t('.fc-g4')
        r.check('quatre notes : Raté, Difficile, Correct, Facile',
                g.split('\n')[::2] == ['Raté', 'Difficile', 'Correct', 'Facile'], g)
        r.check('... avec le delai de chacune', g.split('\n')[1::2][:3] == ['1 min', '6 min', '10 min'] and
                g.split('\n')[7].endswith('j'), g)
        b.shot('cartes-pc-revision')
        dem = g.split('\n')[7]
        avance(b, 1)
        pg.clic('[data-g="4"]')
        d = pg.base()
        l = d['logs'][0]
        c = [x for x in d['cards'] if x['q'] == 'France'][0]
        r.check('Facile : le delai applique est celui du bouton', '%d j' % l['j'] == dem and c['st'] == 2,
                (dem, l['j']))
        r.check('historique : note, temps, avant, apres', l['r'] == 4 and l['av']['st'] == 0 and
                l['s'] == c['s'] == 8.2956 and l['ms'] >= 1000 and l['c'] == c['id'], l)
        r.check('carte suivante', pg.t('.fc-qq') == 'Japon')
        note(pg, 1)
        r.check('ratee : elle attend, une autre passe', pg.t('.fc-qq') == 'Italie')
        b.key('z', 'KeyZ', 90)
        b.wait(0.4)
        d = pg.base()
        ja = [x for x in d['cards'] if x['q'] == 'Japon'][0]
        r.check('annuler : la carte revient comme avant, la ligne reste marquee',
                pg.t('.fc-qq') == 'Japon' and ja['st'] == 0 and ja['reps'] == 0 and
                [x['x'] for x in d['logs'] if x['r'] == 1] == [1], ja)
        note(pg, 3)
        note(pg, 3)
        r.check('il ne reste que des cartes en attente : on les remontre', pg.t('.fc-qq') == 'Japon')
        note(pg, 3)
        note(pg, 2)
        note(pg, 3)
        x = pg.t('.fc-rev')
        r.check('fin : bilan sans points a gagner', 'fait pour aujourd\'hui' in x and '6 réponses' in
                x.replace('\n', ' ') and '100 %' in x, x)
        b.shot('cartes-pc-fin')
        pg.clic('.fc-notes [data-close]')
        r.check('plus rien a revoir : le bouton Réviser est eteint', b.ev(
            "document.querySelector('#cartes-view [data-a=rev]').disabled") and
            'tout pour aujourd' in pg.t('.fc-top'), pg.t('.fc-top'))
        r.check('pas de points, pas de serie, rien dans localStorage', b.ev(
            "Object.keys(localStorage).filter(function(k){return /cart|fc-|flash/i.test(k);})") == [])

        print('[Deux jours apres]')
        avance(b, 3 * JOUR)
        pg.recharge()
        pg.va('cartes')
        r.check('les cartes dues reviennent', '2' in pg.t('.fc-n') and '2 à revoir' in pg.t('.fc-top'),
                pg.t('.fc-top'))
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        note(pg, 1)
        d = pg.base()
        x = sorted(d['logs'], key=lambda y: y['t'])[-1]
        c = [y for y in d['cards'] if y['id'] == x['c']][0]
        r.check('Raté sur une carte connue : 10 min, un oubli de plus', x['vus'] == 3 and x['wt'] == 600000 and
                c['st'] == 3 and c['laps'] == 1, (x, c))
        pg.ferme()

        print('[Corriger, supprimer, regler]')
        pg.clic('.fc-deck')
        pg.clic('.fc-cards button')
        q0 = b.ev("document.querySelector('.fc-form [name=q]').value")
        r.check('historique de la carte', 'Historique' in pg.t('.fc-histo'), pg.t('.fc-histo'))
        avant = [x for x in pg.base()['cards'] if x['q'] == q0][0]
        fill(b, '.fc-form [name="a"]', 'Corrigée')
        pg.valide()
        apres = [x for x in pg.base()['cards'] if x['q'] == q0][0]
        r.check('corriger garde ce qui est appris', apres['a'] == 'Corrigée' and all(
            apres[k] == avant[k] for k in ('st', 's', 'd', 'due', 'reps')), apres)
        pg.clic('.fc-cards button')
        pg.clic('.fc-form [data-a="del"]', 0.5)
        n = b.ev("document.querySelectorAll('.fc-cards button').length")
        pg.clic('.fc-msg button', 0.5)
        r.check('supprimer une carte, puis annuler', n == 2 and
                b.ev("document.querySelectorAll('.fc-cards button').length") == 3, n)
        pg.clic('dialog[open] [data-a="edit"]')
        pg.clic('.fc-form [data-a="del"]', 0.6)
        r.check('supprimer le paquet', not has(b, '.fc-deck') and not has(b, 'dialog[open]'))
        b.until("!!document.querySelector('.jd-toast button')", 4)
        pg.clic('.jd-toast button', 0.5)
        r.check('... et annuler', has(b, '.fc-deck') and '3 cartes' in pg.t('.fc-deck'), pg.t('.fc-deck'))
        pg.clic('#cartes-view [data-a="regl"]')
        fill(b, '.fc-form [name="n"]', '5')
        fill(b, '.fc-form [name="r"]', '95')
        pg.valide()
        m = pg.base()['meta']
        r.check('reglages gardes', m and m[0]['neuves'] == 5 and m[0]['ret'] == 0.95, m)

        id_ = pg.paquet('Limite', [('q%d' % i, 'a') for i in range(12)])
        r.check('5 nouvelles au plus par jour', '5 nouvelles' in pg.t('.fc-top'), pg.t('.fc-top'))
        x = b.ev("(async()=>{const D=%s,e=await D.lire();let n=0;for(;;){const c=D.suivante(e,%s,Date.now());"
                 "if(!c||n>40) break;await D.repondre(e,c.id,4,Date.now(),1000);n++;}return n;})()" % (C, J(id_)))
        pg.va('home')
        pg.va('cartes')
        r.check('... la limite tient pendant la revision', x == 5, x)

        print('[Le reste de l\'app]')
        pg.va('pomo')
        r.check('Pomodoro toujours la', b.ev("!document.querySelector('#pomo-view').classList.contains('hidden')"
                "&&document.querySelector('#cartes-view').classList.contains('hidden')"))
        pg.va('meth')
        r.check('Methodes toujours la', b.ev("document.querySelector('#focus-sw .on').dataset.fs") == 'meth')
    with Page(lang='en') as pg:
        pg.paquet('Deck', [('one', 'un')])
        r.check('anglais', '1 card' in pg.t('.fc-deck') and 'Review' in pg.t('.fc-top') and
                'Cards' in pg.t('#focus-sw'), pg.t('#cartes-view'))
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        pg.clic('.fc-voir', 0.4)
        r.check('notes en anglais : Again, Hard, Good, Easy', pg.t('.fc-g4').split('\n')[::2] ==
                ['Again', 'Hard', 'Good', 'Easy'], pg.t('.fc-g4'))

# ==========================================================================
if partie(3):
    print('[Import massif]')
    with Page() as pg:
        b = pg.b
        pg.clic('#cartes-view [data-a="import"]')
        fill(b, '.fc-imp [name="nom"]', 'Anglais')
        fill(b, '.fc-imp [name="txt"]', 'chien ; dog\nchat ; cat\nchien ; dog\nrien')
        b.wait(0.5)
        x = pg.t('.fc-res')
        r.check('apercu : nouvelles, doublon, ligne ignoree', '2 nouvelles cartes' in x and
                '1 doublon ignoré' in x and '1 ligne ignorée' in x, x)
        b.shot('cartes-pc-import')
        pg.valide(0.7)
        d = pg.base()
        r.check('import : 2 cartes', len(d['cards']) == 2 and len(d['decks']) == 1, len(d['cards']))
        b.ev("(async()=>{const D=%s,e=await D.lire(),c=Array.from(e.cards.values()).find(x=>x.q==='chien');"
             "await D.repondre(e,c.id,4,Date.now(),900);})()" % C)
        pg.recharge()
        pg.va('cartes')
        pg.clic('.fc-deck')
        pg.clic('dialog[open] [data-a="import"]')
        fill(b, '.fc-imp [name="txt"]', 'chien ; hound\nchat ; cat\nCHAT ; majuscules\noiseau ; bird')
        b.wait(0.5)
        r.check('deja la avec une autre reponse : au choix', '1 carte existe déjà' in pg.t('.fc-maj') and
                '2 nouvelles' in pg.t('.fc-res'), pg.t('.fc-imp'))
        b.ev("document.querySelector('.fc-maj input').click();true")
        b.wait(0.2)
        pg.valide(0.7)
        d = pg.base()
        c = [x for x in d['cards'] if x['q'] == 'chien']
        r.check('reponse remplacee, progression gardee, aucun doublon', len(c) == 1 and c[0]['a'] == 'hound' and
                c[0]['st'] == 2 and len(d['cards']) == 4, c)
        pg.ferme()

        # fichier de 20 010 lignes, en windows-1252
        f = os.path.join(tempfile.gettempdir(), 'justdo-cartes-%d.csv' % os.getpid())
        with open(f, 'wb') as h:
            h.write('\n'.join('été %d;réponse %d' % (i, i) for i in range(20010)).encode('cp1252'))
        pg.clic('#cartes-view [data-a="import"]')
        doc = b.call('DOM.getDocument')['root']['nodeId']
        n = b.call('DOM.querySelector', {'nodeId': doc, 'selector': '.fc-file input'})['nodeId']
        t0 = time.time()
        b.call('DOM.setFileInputFiles', {'nodeId': n, 'files': [f]})
        ok = b.until("/20.000 nouvelles/.test(document.querySelector('.fc-res').innerText)", 20)
        t1 = time.time() - t0
        r.check('fichier de 20 010 lignes : 20 000 lues, 10 signalees', ok and '10 lignes ignorées' in
                pg.t('.fc-res'), '%.1f s' % t1)
        r.check('accents d\'un fichier Windows', 'été 0' in pg.t('.fc-res'), pg.t('.fc-ex'))
        t0 = time.time()
        pg.valide(0)
        ok = b.until("!document.querySelector('.fc-imp[open]')", 60)
        r.check('20 000 cartes enregistrees', ok and len(pg.base()['cards']) == 20004, '%.1f s' % (time.time() - t0))
        os.remove(f)
        t0 = b.ev("(async()=>{const t=performance.now();await %s.lire();return performance.now()-t;})()" % C)
        r.check('... et relues vite', t0 < 6000, '%d ms' % t0)

        print('[Tout ou rien]')
        x = b.ev("(async()=>{const D=%s,e=await D.lire(),k=[...e.decks.keys()][0],n=e.cards.size;const p="
                 "IDBObjectStore.prototype.put;let i=0;IDBObjectStore.prototype.put=function(v){if(++i===50)"
                 " throw new DOMException('plein','QuotaExceededError');return p.call(this,v);};let ko='';"
                 "try{await D.ajouter(e,k,Array.from({length:100},(_,j)=>({q:'zz'+j,a:'b'})));}catch(x){"
                 "ko=x.code;}IDBObjectStore.prototype.put=p;const f=await D.lire();return [ko,f.cards.size-n,"
                 "e.cards.size-n];})()" % C)
        r.check('panne au milieu d\'un import : rien n\'est ajoute', x[0] == 'plein' and x[1] == 0 and x[2] == 0, x)

    print('[Telephone, 2 000 cartes, hors connexion]')
    with Page(tel=True) as pg:
        b = pg.b
        b.shot('cartes-tel-vide')
        id_ = pg.paquet('Vocabulaire', None, "Array.from({length:2000},(_,i)=>({q:'Mot numéro '+i,"
                        "a:'Réponse '+i}))")
        # 1 500 deja apprises, a revoir aujourd'hui
        b.ev("(async()=>{const D=%s,e=await D.lire(),L=[...e.cards.values()].slice(0,1500),t=Date.now();"
             "await new Promise((ok,ko)=>{const q=indexedDB.open('justdo-cartes');q.onsuccess=()=>{const d=q.result,"
             "x=d.transaction('cards','readwrite'),s=x.objectStore('cards');L.forEach((c,i)=>s.put(Object.assign("
             "{},c,{st:2,s:5+i%%9,d:5,last:t-864e5*(6+i%%5),due:t-864e5*(i%%4),reps:3})));x.oncomplete=()=>{"
             "d.close();ok();};x.onabort=ko;};});})()" % C)
        pg.recharge()
        pg.va('cartes')
        r.check('2 000 cartes : 1 500 a revoir, 20 nouvelles', '1 500 à revoir · 20 nouvelles' in pg.t('.fc-top'),
                pg.t('.fc-top'))
        b.shot('cartes-tel-accueil')
        r.check('rien ne depasse en largeur', b.ev("document.documentElement.scrollWidth<=innerWidth"))
        x = b.ev("(function(){var L=Array.from(document.querySelectorAll('#cartes-view button,#focus-sw button'))"
                 ".map(function(e){var r=e.getBoundingClientRect();return [e.innerText,Math.round(r.height),"
                 "e.scrollWidth-e.clientWidth];});return L.filter(function(x){return x[1]<36||x[2]>1;});})()")
        r.check('boutons assez grands, textes entiers', x == [], x)
        x = b.ev("(async()=>{const D=%s,e=await D.lire(),t=Date.now();let m=0;for(let i=0;i<30;i++){const a="
                 "performance.now();const c=D.suivante(e,null,t);D.apercu(e,c,t);D.comptes(e,t);await D.repondre(e,"
                 "c.id,3,t+i,1500);m=Math.max(m,performance.now()-a);}return m;})()" % C)
        r.check('une reponse : aucune attente visible', x < 250, '%d ms au pire' % x)
        pg.va('home')
        pg.va('cartes')
        pg.clic('.fc-deck', 0.5)
        r.check('le paquet n\'affiche que 50 cartes a la fois',
                b.ev("document.querySelectorAll('.fc-cards button').length") == 50)
        b.shot('cartes-tel-paquet')
        r.check('le paquet prend tout l\'ecran', b.ev(
            "(function(){var x=document.querySelector('.fc-page').getBoundingClientRect();return x.width===innerWidth"
            "&&Math.abs(x.height-innerHeight)<2;})()"))
        b.ev("history.back();true")
        b.wait(0.6)
        r.check('retour du telephone : le paquet se ferme, on reste dans Cartes',
                not has(b, 'dialog[open]') and b.ev("!document.querySelector('#cartes-view').classList"
                                                    ".contains('hidden')"))
        # hors connexion : le service worker sert l'app
        b.until("navigator.serviceWorker.getRegistration().then(function(x){return !!(x&&x.active);})", 20)
        b.goto(URL)
        pg.pret()
        b.until("!!navigator.serviceWorker.controller", 10)
        n0 = len(b.errors)
        b.call('Network.emulateNetworkConditions', {'offline': True, 'latency': 0,
                                                    'downloadThroughput': 0, 'uploadThroughput': 0})
        b.goto(URL)
        pg.pret()
        pg.va('cartes')
        r.check('hors connexion : l\'app et les cartes s\'ouvrent', '1' in pg.t('.fc-n') and
                has(b, '.fc-deck') and b.ev("!!navigator.serviceWorker.controller"), pg.t('.fc-top'))
        n = len(pg.base()['logs'])
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        b.shot('cartes-tel-question')
        pg.clic('.fc-voir', 0.4)
        b.shot('cartes-tel-notes')
        x = b.ev("Array.from(document.querySelectorAll('.fc-g4 button')).map(function(e){var r=e."
                 "getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),e.scrollWidth<="
                 "e.clientWidth,r.bottom<=innerHeight];})")
        r.check('quatre boutons larges, au bas de l\'ecran', len(x) == 4 and all(
            y[0] >= 72 and y[1] >= 56 and y[2] and y[3] for y in x), x)
        avance(b, 1)
        pg.clic('[data-g="3"]')
        r.check('hors connexion : la reponse est gardee', len(pg.base()['logs']) == n + 1)
        b.swipe(330, 400, 60, 400)
        b.wait(0.5)
        r.check('glisser pendant la revision ne change pas d\'onglet', has(b, '.fc-rev[open]'))
        b.goto(URL)
        pg.pret()
        r.check('... meme apres avoir relance l\'app sans Internet', len(pg.base()['logs']) == n + 1)
        b.call('Network.emulateNetworkConditions', {'offline': False, 'latency': 0,
                                                    'downloadThroughput': -1, 'uploadThroughput': -1})
        # requetes refusees pendant la coupure : attendu
        b.errors[n0:] = [e for e in b.errors[n0:] if 'ERR_INTERNET_DISCONNECTED' not in e]
    with Page(tel=(320, 640)) as pg:
        b = pg.b
        pg.paquet('Un nom de paquet vraiment très long pour un petit écran', [
            ('Une question très longue ' * 30, 'Une réponse très longue ' * 60)])
        r.check('petit ecran : rien ne depasse', b.ev("document.documentElement.scrollWidth<=innerWidth"))
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        pg.clic('.fc-voir', 0.4)
        x = b.ev("(function(){var f=document.querySelector('.fc-face'),g=document.querySelector('.fc-g4')."
                 "getBoundingClientRect(),s=f.scrollHeight>f.clientHeight;f.scrollTop=0;var q=document"
                 ".querySelector('.fc-qq').getBoundingClientRect().top>=f.getBoundingClientRect().top;"
                 "return [s,g.bottom<=innerHeight&&g.right<=innerWidth,q,f.scrollWidth<=f.clientWidth];})()")
        r.check('texte tres long : il defile, les notes restent visibles', all(x), x)
        b.shot('cartes-tel-long')

# ==========================================================================
if partie(4):
    print('[Plusieurs comptes sur le meme appareil]')
    with Page() as pg:
        b = pg.b

        def compte(n):
            b.ev((session(n) if n else "localStorage.removeItem('justdo-auth-session');") + 'true')
            pg.recharge()
            b.wait(0.8)
            pg.va('cartes')
        pg.paquet('Sans compte', [('s1', 'a'), ('s2', 'b')])
        compte('alice')
        x = pg.t('#cartes-view')
        r.check('Alice se connecte : les cartes de l\'appareil ne sont pas prises d\'office',
                not has(b, '.fc-deck') and '2 cartes sur cet appareil' in x, x)
        pg.paquet('Paquet Alice', [('secret-alice', 'x')])
        compte('bob')
        x = pg.t('#cartes-view')
        r.check('Bob ne voit pas les cartes d\'Alice', 'Alice' not in x and not has(b, '.fc-deck'), x)
        x = b.ev("%s.exporter()" % C)
        r.check('... ni dans sa sauvegarde', x is None, x)
        pg.clic('#cartes-view [data-a="adopter"]', 0.8)
        d = pg.base()
        r.check('Bob range celles de l\'appareil : en une fois, chez lui', '2 cartes' in pg.t('.fc-deck') and
                not [y for y in d['cards'] if y['o'] == 'local'] and
                len([y for y in d['cards'] if y['o'] == 'u:bob'] or
                    [y for y in d['cards'] if y['o'] == 'u:u-bob']) == 2,
                sorted(set(y['o'] for y in d['cards'])))
        compte('alice')
        x = pg.t('#cartes-view')
        r.check('Alice retrouve les siennes, et rien d\'autre', 'Paquet Alice' in x and
                'Sans compte' not in x and 'sur cet appareil' not in x, x)

        print('[Compte change pendant la revision]')
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        r.check('carte d\'Alice', pg.t('.fc-qq') == 'secret-alice')
        b.key(' ', 'Space', 32)
        b.wait(0.4)
        b.ev("window.__u=window.JustDoAuth.user;window.JustDoAuth.user=function(){return {id:'u-bob',"
             "pseudo:'bob'};};true")
        b.key('3', 'Digit3', 51)
        b.wait(0.8)
        d = pg.base()
        r.check('la reponse n\'est ecrite nulle part', not d['logs'], d['logs'])
        r.check('... et la carte d\'Alice n\'est plus a l\'ecran', 'secret-alice' not in
                b.ev('document.body.innerText'))
        pg.ferme()
        x = b.ev("(async()=>{const D=%s,e=await D.lire();window.JustDoAuth.user=window.__u;const ko=[];"
                 "for(const f of [()=>D.paquet(e,{name:'x'}),()=>D.ajouter(e,[...e.decks.keys()][0],[{q:'a',"
                 "a:'b'}]),()=>D.options(e,{neuves:3})]){try{await f();ko.push('ecrit');}catch(x){ko.push("
                 "x.code);}}return ko;})()" % C)
        r.check('aucune ecriture possible dans l\'espace d\'un autre', x == ['compte'] * 3, x)
        compte(None)
        x = pg.t('#cartes-view')
        r.check('deconnexion : rien n\'est montre, on dit ou elles sont', not has(b, '.fc-deck') and
                'rangées dans un compte' in x, x)

        print('[Rien ne part vers le compte Cloud]')
        appels = json.dumps(sb_calls(b))
        r.check('aucun envoi ne contient de carte', len(appels) > 10 and 'secret-alice' not in appels and
                'Paquet Alice' not in appels and '"decks"' not in appels, len(appels))

        print('[Deux fenetres ouvertes]')
        compte('alice')
        b.ev("window.__f=window.open(location.href);true")
        # la fin du chargement : avant compte.js, l'app ne sait pas encore qui
        # est connecte
        b.until("!!(window.__f&&window.__f.JustDoAuth&&"
                "window.__f.document.readyState==='complete')", 15)
        x = b.ev("(async()=>{const A=%s,B=window.__f.JustDoCartes,a=await A.lire(),z=await B.lire(),"
                 "id=[...a.cards.keys()][0],t=Date.now();await A.repondre(a,id,3,t,1);let ko='';try{await "
                 "B.repondre(z,id,1,t+5,1);}catch(x){ko=x.code;}const f=await A.lire();return [ko,"
                 "f.cards.get(id).reps,f.jour.n];})()" % C)
        r.check('la meme carte notee deux fois : la seconde est refusee', x == ['conflit', 1, 1], x)
        b.ev("window.__f.close();true")
        b.goto(URL + '?direct=1#cartes')
        pg.pret()
        b.until("!!document.querySelector('#cartes-view .fc')", 8)
        r.check('lancement directement sur Cartes : celles du compte', 'Paquet Alice' in
                pg.t('#cartes-view'), pg.t('#cartes-view')[:80])

# ==========================================================================
if partie(5):
    print('[Sauvegarde et restauration]')
    with Page() as pg:
        b = pg.b
        # le fichier telecharge est garde au lieu d'etre enregistre
        ESP = ("window.__f='';(function(){var c=URL.createObjectURL;URL.createObjectURL=function(x){"
               "if(x&&x.type==='application/json') x.text().then(function(s){window.__f=s;});return "
               "c.call(URL,x);};HTMLAnchorElement.prototype.click=function(){};})();true")

        def exporte():
            pg.va('settings')
            b.ev(ESP)
            pg.clic('#st-bk-exp', 0)
            b.until("!!window.__f", 8)
            return b.ev('window.__f')

        def restaure(txt, valide=True):
            pg.va('settings')
            b.ev("(function(s){var i=document.getElementById('st-bk-file'),d=new DataTransfer();d.items.add("
                 "new File([s],'s.json',{type:'application/json'}));i.files=d.files;i.dispatchEvent(new "
                 "Event('change'));})(%s);true" % J(txt))
            b.until("!!document.getElementById('st-bk-ok')||window.__dit.length>0", 5)
            msg = pg.t('#settings-view') if has(b, '#settings-view') else nb(b.ev('document.body.innerText'))
            if valide and has(b, '#st-bk-ok'):
                b.ev("window.__avant=1;document.getElementById('st-bk-ok').click();true")
                b.until("!window.__avant&&document.readyState==='complete'", 10)
                pg.pret()
            return msg
        vide = json.loads(exporte())
        r.check('sans cartes : le fichier est comme avant', sorted(vide) == ['app', 'data', 'date', 'version'],
                sorted(vide))
        id_ = pg.paquet('Histoire', [('q%d' % i, 'a%d' % i) for i in range(30)])
        b.ev("(async()=>{const D=%s,e=await D.lire(),t=Date.now();for(let i=0;i<12;i++){const c=D.suivante(e,"
             "null,t);const l=await D.repondre(e,c.id,1+i%%4,t+i,1200);if(i===5) await D.annuler(e,l);}"
             "await D.options(e,{neuves:7});})()" % C)
        b.ev("localStorage.setItem('justdo-essai','\"valeur\"');true")
        s = exporte()
        j = json.loads(s)
        r.check('avec : paquets, cartes, historique complet, reglages', len(j['cartes']['cards']) == 30 and
                len(j['cartes']['logs']) == 12 and j['cartes']['opts']['neuves'] == 7, len(s))
        r.check('aucun identifiant de compte dedans', '"o"' not in json.dumps(j['cartes']))
        avant = pg.base('local')
        b.goto('about:blank')
        b.call('Storage.clearDataForOrigin', {'origin': URL.split('/index')[0], 'storageTypes':
                                              'indexeddb,local_storage'})
        b.goto(URL)
        b.ev("localStorage.setItem('justdo-lang','fr');localStorage.setItem('justdo-seen-version','9.9.9');"
             + DEPART_FAIT + FETE_VUE + 'true')
        pg.recharge()
        r.check('tout efface', not pg.base().get('cards'))
        m = restaure(s)
        r.check('le message dit combien de cartes reviennent', '30 dans le fichier' in m, m[-400:])
        apres = pg.base('local')
        tri = lambda d, k: sorted(d[k], key=lambda x: x.get('id', ''))
        r.check('apres restauration : cartes et historique identiques, au detail pres', all(
            tri(avant, k) == tri(apres, k) for k in ('decks', 'cards', 'logs')) and
            apres['meta'][0]['neuves'] == 7, [len(apres[k]) for k in ('decks', 'cards', 'logs')])
        r.check('... et le reste de l\'app aussi', b.ev("localStorage.getItem('justdo-essai')") == '"valeur"')

        print('[Restaurer sans rien perdre]')
        b.ev("(async()=>{const D=%s,e=await D.lire(),L=[...e.cards.values()].sort((a,b)=>a.n-b.n);await D.ajouter("
             "e,%s,[{q:'apres',a:'x'}]);await D.supprimer(e,'cards',L[0].id,true);await D.corriger(e,L[1].id,"
             "'q1','corrigee');})()" % (C, J(id_)))
        restaure(s)
        d = {x['q']: x for x in pg.base('local')['cards']}
        r.check('la carte ajoutee depuis reste, la supprimee revient, la plus recente gagne',
                'apres' in d and not d['q0']['del'] and d['q1']['a'] == 'corrigee' and len(d) == 31, len(d))
        n = len(pg.base('local')['logs'])
        restaure(s)
        r.check('restaurer deux fois ne double rien', len(pg.base('local')['logs']) == n == 12 and
                len(pg.base('local')['cards']) == 31, n)

        print('[Fichiers abimes]')
        x = json.loads(s)
        k = x['cartes']
        k['cards'][0].pop('q')
        k['cards'][1]['s'] = 'NaN'
        k['cards'][2]['k'] = 'd_inconnu'
        k['cards'][3] = None
        k['cards'][4]['id'] = '<img src=x>'
        k['cards'][5]['d'] = 99
        k['logs'][0]['r'] = 9
        k['logs'].append('n importe quoi')
        v = b.ev("(function(s){var v=%s.verifier(JSON.parse(s).cartes);return [v.n,v.perdues,v.logs.size];})(%s)"
                 % (C, J(json.dumps(x))))
        r.check('lignes illisibles laissees de cote, le reste passe', v[0] == 26 and v[1] == 4 and v[2] < 12, v)
        x = json.loads(s)
        x['cartes'] = {'v': 9, 'decks': 'non'}
        x['data']['justdo-essai'] = '"autre"'
        n = len(pg.base('local')['cards'])
        m = restaure(json.dumps(x))
        r.check('partie cartes illisible : on le dit, le reste est restaure, rien n\'est perdu',
                'illisibles' in m and b.ev("localStorage.getItem('justdo-essai')") == '"autre"' and
                len(pg.base('local')['cards']) == n, m[-300:])
        m = restaure('{"app":"autre"}')
        r.check('fichier d\'autre chose : refuse', b.ev('window.__dit.length') == 1 and
                not has(b, '#st-bk-ok'), b.ev('window.__dit'))
        pg.recharge()
        restaure(json.dumps(vide))
        r.check('ancienne sauvegarde, sans cartes : les cartes restent', len(pg.base('local')['cards']) == n)
        b.ev("window.IDBObjectStore.prototype.put=function(){throw new Error('panne');};"
             "localStorage.setItem('justdo-essai','\"garde\"');true")
        pg.va('settings')
        # memes cartes sous d'autres noms : il y a donc bien 30 cartes a ecrire
        restaure(s.replace('"c_', '"c_zz'), valide=False)
        pg.clic('#st-bk-ok', 0.8)
        r.check('cartes impossibles a ecrire : rien n\'est change', b.ev(
            "localStorage.getItem('justdo-essai')") == '"garde"' and 'restaurées' in
            ' '.join(b.ev('window.__dit') or []), b.ev('window.__dit'))
        b.errors[:] = [e for e in b.errors if 'panne' not in e]   # panne voulue
        pg.recharge()

        print('[Sauvegarde de 2 000 cartes]')
        pg.va('cartes')
        pg.paquet('Gros', None, "Array.from({length:2000},(_,i)=>({q:'Q'+i,a:'R'+i}))")
        t0 = time.time()
        s = exporte()
        r.check('exportee', len(json.loads(s)['cartes']['cards']) == 2031, '%d Ko, %.1f s' % (
            len(s) // 1024, time.time() - t0))
    with Page(vue=None) as pg:
        b = pg.b
        b.call('Page.addScriptToEvaluateOnNewDocument', {'source':
               "Object.defineProperty(window,'indexedDB',{get:function(){return undefined;}});"})
        pg.recharge()
        b.ev("setView('cartes');true")
        b.wait(0.6)
        x = nb(text(b, '#cartes-view'))
        pg.va('pomo')
        r.check('stockage bloque : un message clair, le Pomodoro marche', 'bloque' in x and
                b.ev("!document.querySelector('#pomo-view').classList.contains('hidden')"), x)

# ==========================================================================
if partie(6):
    print('[Rien de perdu, rien de melange]')
    with Page() as pg:
        b = pg.b
        ESP = ("window.__f='';(function(){var c=URL.createObjectURL;URL.createObjectURL=function(x){"
               "if(x&&x.type==='application/json') x.text().then(function(s){window.__f=s;});return "
               "c.call(URL,x);};HTMLAnchorElement.prototype.click=function(){};})();window.__dit=[];true")
        LOCAL = ("window.justdoOpenAccount();Array.from(document.querySelectorAll('dialog[open] button'))"
                 ".find(function(x){return /Mode Local/i.test(x.innerText);}).click();true")

        def js(code):
            return b.ev("(async()=>{const D=%s,e=await D.lire(),par=q=>[...e.cards.values()].find("
                        "c=>c.q===q),t=Date.now();%s})()" % (C, code))

        def compte(n):
            b.ev((session(n) if n else "localStorage.removeItem('justdo-auth-session');") + 'true')
            pg.recharge()
            b.wait(0.8)

        def exporte(sel='#st-bk-exp'):
            if sel == '#st-bk-exp':
                pg.va('settings')
            b.ev(ESP)
            pg.clic(sel, 0)
            b.until("!!window.__f", 8)
            return b.ev('window.__f')

        def choisit(txt, sel='#st-bk-file'):
            b.ev("(function(s){var i=document.querySelector(%s),d=new DataTransfer();d.items.add(new File("
                 "[s],'s.json'));i.files=d.files;i.dispatchEvent(new Event('change'));})(%s);true" % (
                     J(sel), J(txt)))
            b.wait(0.5)

        def restaure(txt, coche=False):
            pg.va('settings')
            choisit(txt)
            m = nb(b.ev("document.getElementById('st-bk-ok').closest('.st-card').innerText"))
            if coche:
                pg.clic('#st-bk-cartes', 0.1)
            b.ev("window.__avant=1;document.getElementById('st-bk-ok').click();true")
            b.until("!window.__avant&&document.readyState==='complete'", 10)
            pg.pret()
            return m

        def carte(q, o=None):
            return [c for c in pg.base()['cards'] if c['q'] == q and (not o or c['o'] == o)]

        compte('alice')
        pg.paquet('Paquet Alice', [('a%d' % i, 'r') for i in range(5)])
        js("await D.repondre(e,par('a0').id,3,t,900);")
        fa = exporte()
        r.check('fichier : le compte est reconnu sans y etre ecrit', json.loads(fa)['cartes']['de'] and
                'u-alice' not in json.dumps(json.loads(fa)['cartes']) and '@' not in
                json.dumps(json.loads(fa)['cartes']), json.loads(fa)['cartes']['de'])

        print('  1. ranger dans un compte garde le plus recent')
        js("await D.repondre(e,par('a0').id,3,t+864e5,900);await D.corriger(e,par('a1').id,'a1','NEUF');"
           "await D.supprimer(e,'cards',par('a4').id,true);")
        avant = pg.base('u:u-alice')
        compte(None)
        m = restaure(fa, coche=True)
        r.check('sans compte : on explique, une case a cocher', 'viennent d\'un compte' in m and
                'connecte-toi' in m, m)
        js("await D.ajouter(e,[...e.decks.keys()][0],[{q:'locale',a:'x'}]);")
        compte('alice')
        pg.va('cartes')
        pg.clic('#cartes-view [data-a="adopter"]', 0.8)
        d = pg.base('u:u-alice')
        c = {x['q']: x for x in d['cards']}
        v = {x['q']: x for x in avant['cards']}
        r.check('progression et texte recents gardes', c['a0'] == v['a0'] and c['a0']['reps'] == 2 and
                c['a1']['a'] == 'NEUF', c['a0'])
        r.check('nouvelle carte ajoutee, supprimee revenue, historique uni, rien en double', len(d['cards'])
                == 6 and not c['a4']['del'] and 'locale' in c and len(d['logs']) == len(avant['logs']) == 2
                and not pg.base('local')['cards'] and not pg.base('local')['logs'], len(d['cards']))

        print('  2. une carte supprimee revient telle qu\'elle etait en dernier')
        js("await D.repondre(e,par('a2').id,4,t,900);await D.corriger(e,par('a2').id,'a2','DERNIER');"
           "await D.supprimer(e,'cards',par('a2').id,true);")
        x = carte('a2')[0]
        m = restaure(fa)
        y = carte('a2')[0]
        r.check('meme progression, meme texte, plus supprimee', x['del'] and not y['del'] and all(
            y[k] == x[k] for k in ('a', 'st', 's', 'd', 'due', 'last', 'reps')) and y['reps'] == 1, y)
        r.check('son propre fichier : aucune question en plus', 'compte' not in m, m)
        d = pg.base()
        restaure(fa)
        r.check('restaurer encore ne change plus rien', pg.base() == d)

        print('  3. fichier d\'un autre compte')
        compte('bob')
        pg.paquet('Paquet Bob', [('b0', 'x')])
        d = pg.base()
        m = restaure(fa)
        r.check('on previent', 'd\'un autre compte' in m and 'Ajouter ces cartes à mon compte' in m, m)
        r.check('case non cochee : aucune carte melangee', pg.base() == d)
        pg.va('settings')
        z = json.loads(fa)
        z['cartes']['cards'].append({'id': 'illisible'})
        choisit(json.dumps(z))
        m = nb(pg.t('#settings-view'))
        r.check('... et les cartes illisibles sont annoncees', '1 illisible(s) laissée(s) de côté' in m)
        pg.clic('#st-bk-no')
        choisit(fa)
        b.shot('cartes-pc-autre-compte')
        b.ev("window.__u=window.JustDoAuth.user;window.JustDoAuth.user=function(){return {id:'u-alice',"
             "pseudo:'x'};};true")
        pg.clic('#st-bk-ok', 0.5)
        r.check('compte change avant de valider : on redemande', has(b, '#st-bk-ok') and
                not has(b, '#st-bk-cartes') and pg.base() == d)
        b.ev("window.JustDoAuth.user=window.__u;true")
        pg.clic('#st-bk-no')
        restaure(fa, coche=True)
        n = pg.base()
        r.check('case cochee : ajoutees a Bob, celles d\'Alice intactes',
                len([x for x in n['cards'] if x['o'] == 'u:u-bob']) == 6 and
                [x for x in n['cards'] if x['o'] == 'u:u-alice'] ==
                [x for x in d['cards'] if x['o'] == 'u:u-alice'])

        print('  4. exporter quand des cartes sont ailleurs')
        pg.va('settings')
        r.check('Parametres : le texte parle des cartes', 'cartes de révision' in pg.t('#settings-view'))
        exporte()
        r.check('connecte, rien en attente : aucune question', b.ev('window.__dit') == [], b.ev('window.__dit'))
        compte(None)
        exporte()
        x = b.ev('window.__dit')
        r.check('deconnecte : on previent avant', len(x) == 1 and 'connecte-toi' in x[0], x)
        b.ev(ESP + ";window.confirm=function(){return false;};true")
        pg.clic('#st-bk-exp', 0.8)
        r.check('... et on peut renoncer', b.ev('window.__f') == '')
        pg.recharge()
        pg.paquet('Sans compte', [('l0', 'x')])
        compte('bob')
        exporte()
        x = b.ev('window.__dit')
        r.check('connecte, cartes de l\'appareil pas rangees : on previent', len(x) == 1 and
                'onglet Cartes' in x[0], x)

        print('  5. fenetre Compte')
        b.ev(LOCAL)
        b.wait(0.4)
        r.check('on dit que les cartes n\'y sont pas', 'Tes cartes de révision n\'y sont pas' in
                pg.t('dialog[open]'))
        b.shot('cartes-pc-fenetre-compte')
        cp = exporte('#acc-exp')
        b.ev("localStorage.setItem('justdo-essai','1');window.__avant=1;true")
        d = pg.base()
        choisit(fa, '#acc-file')
        b.wait(1.2)
        r.check('fichier avec des cartes : refuse, on dit ou l\'importer', b.ev('window.__avant') == 1 and
                'Paramètres > Sauvegarde' in pg.t('.acc-msg, dialog[open]') and 'Rien n\'a été importé' in
                pg.t('dialog[open]') and pg.base() == d)
        choisit(cp, '#acc-file')
        ok = b.until("!window.__avant&&document.readyState==='complete'", 8)
        pg.pret()
        r.check('fichier de Compte : importe comme avant', ok and pg.base() == d)

        print('  6. compte supprime')
        compte('bob')
        pg.va('cartes')
        x = pg.t('#cartes-view')
        r.check('connecte : on voit celles du compte', 'Paquet Bob' in x and 'Sans compte' not in x, x)
        b.ev("window.justdoOpenAccount();document.getElementById('acc-del').click();true")
        b.wait(0.3)
        fill(b, '#acc-del-in', 'SUPPRIMER')
        n = len(sb_calls(b))
        pg.clic('#acc-del-yes', 1.2)
        x = pg.base()
        r.check('ses cartes restent, sans compte, avec leur historique',
                not [y for y in x['cards'] if y['o'] == 'u:u-bob'] and
                sorted(y['q'] for y in x['cards'] if y['o'] == 'local') ==
                ['a0', 'a1', 'a2', 'a3', 'a4', 'b0', 'l0'] and
                [y for y in x['logs'] if y['o'] == 'local'], [(y['o'], y['q']) for y in x['cards']])
        r.check('celles d\'Alice ne bougent pas', [y for y in x['cards'] if y['o'] == 'u:u-alice'] ==
                [y for y in d['cards'] if y['o'] == 'u:u-alice'])
        r.check('compte bien supprime et deconnecte', 'a été supprimé' in pg.t('dialog[open]') and
                not b.ev("localStorage.getItem('justdo-auth-session')") and
                'cartes' not in pg.t('dialog[open] .acc-msg'), pg.t('dialog[open] .acc-msg'))
        pg.ferme()
        b.wait(0.6)
        x = pg.t('#cartes-view')
        r.check('l\'onglet Cartes, reste ouvert derriere, les montre aussitot', 'Paquet Bob' in x and
                'Sans compte' in x, x)
        r.check('aucune carte envoyee', 'Paquet Bob' not in json.dumps(sb_calls(b)))

        # panne (ou app fermee) pendant le deplacement : rien n'est perdu
        compte('carl')
        pg.paquet('Paquet Carl', [('c%d' % i, 'x') for i in range(3)])
        pg.va('home')
        b.ev("window.justdoOpenAccount();document.getElementById('acc-del').click();window.__put="
             "IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new Error("
             "'panne');};true")
        b.wait(0.3)
        fill(b, '#acc-del-in', 'SUPPRIMER')
        pg.clic('#acc-del-yes', 1.0)
        x = pg.base()
        r.check('deplacement impossible : on le dit, le compte est bien supprime, rien n\'est perdu',
                'Relance l\'app' in pg.t('dialog[open] .acc-msg') and
                not b.ev("localStorage.getItem('justdo-auth-session')") and
                len([y for y in x['cards'] if y['o'] == 'u:u-carl']) == 3, pg.t('dialog[open] .acc-msg'))
        pg.recharge()
        pg.va('cartes')
        x = pg.base()
        r.check('... au lancement suivant, elles sont la', 'Paquet Carl' in pg.t('#cartes-view') and
                not [y for y in x['cards'] if y['o'] == 'u:u-carl'] and
                b.ev("localStorage.getItem('jd-cartes-rendre')") is None)
        b.errors[:] = [e for e in b.errors if 'panne' not in e]   # panne voulue

        # serveur en panne : le compte reste, ses cartes aussi
        compte('alice')
        b.ev("localStorage.setItem('__sbmock',JSON.stringify({del:500}));window.justdoOpenAccount();"
             "document.getElementById('acc-del').click();true")
        b.wait(0.3)
        fill(b, '#acc-del-in', 'SUPPRIMER')
        d = pg.base()
        pg.clic('#acc-del-yes', 0.8)
        r.check('suppression refusee par le serveur : rien ne bouge', pg.base() == d)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
