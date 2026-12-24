# @parties-4
# Tableaux perso (v1.10.0) : jusqu'a 5, en heures, oui / non ou en nombre.
# Plusieurs scores par jour, courbe, changement de type sans perdre les
# anciennes notes, limites, suppression, menu, accueil, bilan, telephone,
# anglais.
import datetime
import sys
from cdp import Browser, Report
from outils import (J, block_supabase, click, fill, has, partie, start, text,
                    vis)

r = Report()
errs = []
AUJ = datetime.date.today()
TS = 1797000000000
SES = [{'id': 'push', 'name': 'Push', 'color': '#ff6b6b'}]
C = '#cfg-body '


def jr(n):
    """Date d'il y a n jours."""
    return (AUJ - datetime.timedelta(days=n)).isoformat()


def nb(s):
    """Sans les espaces insecables, pour comparer."""
    return (s or '').replace('\u00a0', ' ').replace('\u202f', ' ')


def tb(i, name, type_, goal, max_=None, unit='', color='#6c8cff', at=0):
    return {'id': i, 'name': name, 'type': type_, 'goal': goal, 'max': max_,
            'unit': unit, 'color': color, 'icon': '', 'at': at, 'ts': TS}


def note(v, k, **x):
    return dict({'value': v, 'cat': None, 'k': k, 'ts': TS}, **x)


CINQ = [tb('custom', 'Code de la route', 'number', 35, 40),
        tb('t_lecture', 'Lecture', 'hours', 0.5, color='#f2c14e', at=1),
        tb('t_eau00', 'Eau', 'number', 6, unit='verres', color='#4cc3e8', at=2),
        tb('t_anglais', 'Anglais', 'hours', 0.5, color='#ff7ab8', at=3),
        tb('t_ecran', "Pas d'écran après 22 h", 'binary', 1, color='#b07cff', at=4)]


class Page:
    def __init__(self, w=1280, h=900, mobile=False, lang='fr', cfg=None,
                 data=None):
        self.b = Browser(w, h)
        block_supabase(self.b)
        if mobile:
            self.b.mobile(w, h)
        x = ''
        if cfg is not None:
            x += "localStorage.setItem('justdo-cfg',%s);" % J(J(cfg))
        if data is not None:
            x += "localStorage.setItem('justdo-data',%s);" % J(J(data))
        start(self.b, lang=lang, extra=x + '0')

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.b.errors)
        self.b.close()

    # ce qui est enregistre
    def cfg(self):
        return self.b.ev("JSON.parse(localStorage.getItem('justdo-cfg'))")

    def trk(self):
        return self.cfg()['trackers']

    def notes(self, i):
        return self.b.ev("JSON.parse(localStorage.getItem('justdo-data'))[%s]"
                         "||null" % J(i))

    # ce qui est affiche
    def va(self, v):
        self.b.ev("setView(%s);true" % J(v))
        self.b.wait(0.7)

    def stats(self):
        self.b.wait(0.6)
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll('#stats .stat')).map(function(e)"
            "{return e.children[0].textContent+' '+e.children[1].textContent;})")]

    def classe(self, n):
        return self.b.ev("document.querySelector('.cell[data-k=\"%s\"]').className"
                         % jr(n))

    def val(self, sel):
        return self.b.ev("document.querySelector(%s).value" % J(sel))

    def menu(self):
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll('#custom-nav .nav-item'))"
            ".map(function(e){return e.textContent;})")]

    def liste(self, sel):
        return [nb(x) for x in self.b.ev(
            "Array.from(document.querySelectorAll(%s)).map(function(e)"
            "{return e.textContent;})" % J(sel))]

    # gestes
    def clic(self, sel, attente=0.3):
        if not click(self.b, sel):
            raise RuntimeError('introuvable : ' + sel)
        self.b.wait(attente)

    def saisie(self, n=0):
        """Ouvre la fenetre de saisie du jour (0 = aujourd'hui)."""
        self.clic('#fab' if n == 0 else '.cell[data-k="%s"]' % jr(n))

    def ecrit(self, v):
        """Ecrit un nombre : [couleur du champ, message, bouton actif]."""
        fill(self.b, '#e-num', v)
        return self.b.ev(
            "[document.querySelector('#e-num-w').className.replace('e-num','').trim(),"
            "document.querySelector('#e-note').textContent,"
            "!document.querySelector('#e-save').disabled]")

    def enregistre(self):
        self.clic(C + '[data-act="save"]', 0.5)

    def ferme(self):
        self.b.ev("document.querySelectorAll('dialog[open]').forEach("
                  "function(d){d.close();});true")


VIEUX = {jr(i): {'value': v, 'cat': None, 'ts': TS}
         for i, v in ((3, 1), (5, 1.5), (7, .5), (9, 1), (40, .5))}
CODE = {'name': 'Code de la route', 'type': 'hours', 'goal': 1, 'color': '#6c8cff'}

if partie(1):
    with Page(cfg={'sessions': SES, 'custom': CODE, 'ts': TS},
              data={'custom': VIEUX}) as pg:
        b = pg.b
        print('[Le tableau de la 1.9.0 est repris tel quel]')
        u = pg.trk()
        r.check('nom, type, objectif et couleur gardes', len(u) == 1 and
                [u[0][k] for k in ('id', 'name', 'type', 'goal', 'color')] ==
                ['custom', 'Code de la route', 'hours', 1, '#6c8cff'], u)
        r.check('aucune note touchee', pg.notes('custom') == VIEUX)
        r.check('copie simple pour un appareil encore en 1.9.0',
                pg.cfg()['custom'] == CODE, pg.cfg()['custom'])
        pg.va('custom')
        r.check('memes chiffres', pg.stats()[2:] == [
            '5 Jours enregistrés', '54 min Moyenne'], pg.stats())
        r.check('pas de courbe pour des heures', not vis(b, '#curve'))

        print('[Il devient un score sur 40]')
        pg.clic('#filters [data-act="custom"]')
        r.check('fenetre deja remplie', pg.val('#cf-name') == 'Code de la route'
                and has(b, C + '[data-type="hours"].on') and
                has(b, C + '[data-ico="car"].on') and
                not has(b, C + '[data-idea]'))
        pg.clic(C + '[data-type="number"]')
        r.check('35 sur 40 proposes', pg.val('#cf-sGoal') == '35' and
                pg.val('#cf-sMax') == '40')
        x = nb(text(b, '#cfg-tip'))
        r.check('couleurs et anciennes notes expliquees',
                'Vert à partir de 35/40, jaune à partir de 28' in x and
                'Tes 5 jours déjà notés restent' in x, x)
        pg.enregistre()
        u = pg.trk()[0]
        r.check('enregistre', [u['type'], u['goal'], u['max']] ==
                ['number', 35, 40], u)
        n = pg.notes('custom')
        r.check('aucune note perdue, chacune garde son type',
                {k: v['value'] for k, v in n.items()} ==
                {k: v['value'] for k, v in VIEUX.items()} and
                all(v['k'] == 'hours' for v in n.values()), n)
        r.check('oui / non pour un appareil encore en 1.9.0',
                pg.cfg()['custom']['type'] == 'binary')
        r.check('hors du meilleur score et de la moyenne', pg.stats()[2:] == [
            '– Meilleur score', '– Moyenne'], pg.stats())
        r.check('toujours dans la grille et la legende',
                'c-s' in pg.classe(3) and 'Anciennes notes' in text(b, '#legend'))
        r.check('la courbe attend deux scores',
                'après deux scores' in text(b, '#curve'), text(b, '#curve'))

        print('[Noter un score]')
        pg.saisie()
        r.check('champ vide, pret a ecrire, rien a enregistrer',
                pg.val('#e-num') == '' and
                b.ev("document.activeElement.id") == 'e-num' and
                b.ev("document.querySelector('#e-save').disabled") and
                text(b, '#e-num-s') == '/40')
        x = [pg.ecrit(v) for v in ('35', '28', '27', '0', ' 32,5 ')]
        r.check('vert, jaune, rouge', [y[0] for y in x] == [
            'tx-g', 'tx-y', 'tx-r', 'tx-r', 'tx-y'] and all(y[2] for y in x), x)
        x = pg.ecrit('45')
        r.check('plus que le maximum : refuse, avec un message', x[0] == 'bad' and
                nb(x[1]) == 'Ce score va de 0 à 40.' and not x[2], x)
        x = pg.ecrit('douze')
        r.check('autre chose qu\'un nombre : refuse', x[0] == 'bad' and
                'Écris un nombre' in x[1] and not x[2], x)
        pg.ecrit('32')
        b.key('Enter', 'Enter', 13)
        b.wait(0.5)
        n = pg.notes('custom').get(jr(0))
        r.check('Entree enregistre', not has(b, 'dialog[open]') and n and
                [n['value'], n['k'], n['m'], 'vs' in n] ==
                [32, 'number', 40, False], n)

        print('[Plusieurs scores le meme jour]')
        pg.saisie()
        r.check('on ajoute un score a la suite', pg.liste('#e-vals .chip') == [
            '32/40', '+ Nouveau score'] and pg.val('#e-num') == '' and
            text(b, '#e-save') == 'Ajouter' and not vis(b, '#e-del'),
            pg.liste('#e-vals .chip'))
        pg.ecrit('36')
        pg.clic('#e-save', 0.4)
        n = pg.notes('custom')[jr(0)]
        r.check('la journee garde les deux, le meilleur compte',
                n['value'] == 36 and n['vs'] == [32, 36], n)
        r.check('case verte', 'c-g' in pg.classe(0), pg.classe(0))
        r.check('meilleur score et moyenne', pg.stats()[2:] == [
            '36/40 Meilleur score', '34/40 Moyenne'], pg.stats())
        r.check('la courbe apparait : 2 points et l\'objectif',
                b.ev("document.querySelectorAll('#curve .cv-pt').length") == 2
                and text(b, '#curve .cv-goal') == 'Objectif : 35/40' and
                has(b, '#curve .cv-gl'))
        pg.saisie()
        pg.clic('#e-vals [data-i="1"]')
        r.check('un score se relit', pg.val('#e-num') == '36' and
                text(b, '#e-save') == 'Enregistrer' and
                text(b, '#e-del') == 'Supprimer ce score' and vis(b, '#e-del'))
        pg.ecrit('30')
        pg.clic('#e-save', 0.4)
        r.check('... se corrige', pg.notes('custom')[jr(0)]['vs'] == [32, 30] and
                'c-y' in pg.classe(0), pg.notes('custom')[jr(0)])
        pg.saisie()
        pg.clic('#e-vals [data-i="0"]')
        pg.clic('#e-del', 0.4)
        n = pg.notes('custom')[jr(0)]
        r.check('... se supprime, l\'autre reste', n['value'] == 30 and
                'vs' not in n, n)
        pg.saisie()
        pg.clic('#e-vals [data-i="0"]')
        r.check('dernier score : supprimer la journee',
                text(b, '#e-del') == 'Supprimer')
        pg.clic('#e-del', 0.4)
        r.check('... et sa trace pour les autres appareils',
                jr(0) not in pg.notes('custom') and b.ev(
                    "!!JSON.parse(localStorage.getItem('justdo-data-deleted'))[%s]"
                    % J('custom|' + jr(0))))

        print('[Un jour note avant le changement de type]')
        pg.saisie(5)
        x = nb(text(b, '#e-note'))
        r.check('l\'ancienne note est rappelee', 'Déjà noté ce jour-là : 1 h 30' in x
                and pg.val('#e-num') == '' and vis(b, '#e-del'), x)
        pg.ferme()
        r.check('fermer ne change rien', pg.notes('custom')[jr(5)]['value'] == 1.5)
        pg.saisie(5)
        pg.ecrit('31')
        pg.clic('#e-save', 0.4)
        n = pg.notes('custom')[jr(5)]
        r.check('enregistrer la remplace', [n['value'], n['k']] == [31, 'number'], n)

        print('[Apres un rechargement]')
        avant = (pg.trk(), pg.notes('custom'))
        b.reload()
        b.wait(0.8)
        r.check('rien n\'a bouge', (pg.trk(), pg.notes('custom')) == avant)

if partie(2):
    scores = {jr(20): [20], jr(18): [22, 24], jr(15): [25], jr(12): [23, 27, 26],
              jr(9): [29], jr(6): [30, 28], jr(3): [33], jr(1): [36, 34]}
    d = {k: note(max(v), 'number', m=40, **({'vs': v} if len(v) > 1 else {}))
         for k, v in scores.items()}
    d[jr(25)] = note(1.5, 'hours')
    d[jr(22)] = note(1, 'binary')
    with Page(cfg={'sessions': SES, 'trackers': CINQ[:3], 'trkDel': {},
                   'custom': dict(CODE, type='binary', goal=2), 'ts': TS},
              data={'custom': d, 't_lecture': {
                  jr(1): note(.5, 'hours'), jr(2): note(.25, 'hours')},
                  't_eau00': {jr(1): note(7, 'number', m=0),
                              jr(2): note(1, 'number', m=0)}}) as pg:
        b = pg.b
        print('[La courbe]')
        pg.va('custom')
        r.check('un point par score, dans l\'ordre', b.ev(
            "document.querySelector('.cv-ln').getAttribute('points').split(' ').length")
            == 13)
        g = b.ev("""(function(){
          var s=document.querySelector('.cv-box svg').getBoundingClientRect();
          return Array.from(document.querySelectorAll('.cv-pt')).every(function(c){
            var q=c.getBoundingClientRect();
            return q.left>=s.left && q.right<=s.right && q.top>=s.top && q.bottom<=s.bottom;});
        })()""")
        r.check('tous dans le cadre', g)
        t = b.ev("Array.from(document.querySelectorAll('.cv-tk')).map(function(e)"
                 "{return [+e.textContent,+e.getAttribute('y')];})")
        r.check('graduations dans l\'ordre, jusqu\'a 40, avec l\'objectif',
                [35, 40] == sorted(x[0] for x in t)[-2:] and
                all((p[0] - q[0]) * (p[1] - q[1]) < 0 for p in t for q in t
                    if p[0] != q[0]), t)
        x = nb(text(b, '.cv-sub'))
        # 5 derniers : 30, 28, 33, 36, 34 ; 5 d'avant : 25, 23, 27, 26, 29
        r.check('la phrase compare avec les scores d\'avant',
                x == 'Tes 5 derniers scores : 32,2/40 en moyenne, contre 26/40 '
                'pour les 5 d\'avant.', x)
        b.ev("document.querySelector('.cv-box').focus();true")
        b.key('ArrowLeft', 'ArrowLeft', 37)
        b.key('ArrowLeft', 'ArrowLeft', 37)
        x = nb(text(b, '.cv-tip'))
        r.check('au clavier : la valeur, le jour, le numero du score',
                x.startswith('36/40') and 'score 1' in x and
                str(AUJ - datetime.timedelta(days=1)).split('-')[0] in x, x)
        q = b.ev("(function(){var c=document.querySelector('.cv-box')"
                 ".getBoundingClientRect();return [c.left+c.width*0.02+30,c.top+60];})()")
        b.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': q[0], 'y': q[1]})
        b.wait(0.1)
        r.check('a la souris aussi', nb(text(b, '.cv-tip')).startswith('20/40'),
                nb(text(b, '.cv-tip')))
        pg.clic('.cv-list summary')
        x = pg.liste('.cv-list li b')
        r.check('la liste donne chaque jour, le plus recent d\'abord',
                len(x) == 8 and x[0] == '36 · 34 /40' and x[-1] == '20/40', x)
        pg.clic('.cv-list li button')
        r.check('une ligne ouvre la saisie de ce jour, sur le dernier score',
                has(b, '#entry-dlg[open]') and pg.val('#e-num') == '34' and
                pg.liste('#e-vals .chip')[0] == '36/40')
        b.shot('tableaux-1-saisie')
        pg.ecrit('35')
        pg.clic('#e-save', 0.4)
        r.check('la liste reste ouverte', b.ev(
            "document.querySelector('.cv-list').open") and
            pg.liste('.cv-list li b')[0] == '36 · 35 /40')
        r.check('ancienne note « oui / non » : « Fait » dans l\'info-bulle', b.ev(
            "(function(){var c=document.querySelector('.cell[data-k=\"%s\"]');"
            "c.dispatchEvent(new MouseEvent('mousemove',{bubbles:true}));"
            "return document.querySelector('#tip').textContent;})()"
            % jr(22)).endswith('Fait'))
        b.shot('tableaux-2-courbe')

        print('[Une quantite]')
        pg.va('t_eau00')
        r.check('total et moyenne', pg.stats()[2:] == [
            '8 Total · verres', '4 Moyenne'], pg.stats())
        r.check('« 1 verre », « 7 verres »', pg.liste('.cv-list li b') == [
            '7 verres', '1 verre'], pg.liste('.cv-list li b'))
        pg.saisie()
        r.check('zero n\'est pas une quantite', not pg.ecrit('0')[2])
        pg.ecrit('1')
        r.check('l\'unite s\'accorde : 1 verre', text(b, '#e-num-s') == 'verre')
        fill(b, '#e-num', '')
        r.check('... sinon verres', text(b, '#e-num-s') == 'verres')
        x = b.ev("[[1,'pages lues'],[2,'pages lues'],[1.5,'morceaux'],[1,'fois'],"
                 "[1,'mots anglais'],[1,'km/s'],[1,'L'],[1200,'pas']]"
                 ".map(function(u){return fmtQ(u[0],0,u[1]);})")
        r.check('... pour d\'autres unites', [nb(y) for y in x] == [
            '1 page lue', '2 pages lues', '1,5 morceau', '1 fois',
            '1 mot anglais', '1 km/s', '1 L', '1 200 pas'], x)
        pg.clic('#e-val-wrap [data-d="1"]')
        pg.clic('#e-val-wrap [data-d="1"]')
        r.check('bouton + : un par un', pg.val('#e-num') == '2')
        pg.clic('#e-presets [data-v="9"]')
        r.check('valeurs toutes pretes : 3, 6, 9', pg.val('#e-num') == '9' and
                pg.liste('#e-presets .e-pre') == ['3', '6', '9'])
        pg.clic('#e-save', 0.4)
        n = pg.notes('t_eau00')[jr(0)]
        r.check('un seul total par jour', n['value'] == 9 and 'vs' not in n, n)
        pg.saisie()
        r.check('on le relit pour le changer', pg.val('#e-num') == '9' and
                not vis(b, '#e-vals') and text(b, '#e-save') == 'Enregistrer')
        pg.ferme()
        avant = pg.stats()[2:]
        b.ev("data.t_eau00[%s]={value:'x',cat:null,k:'number',m:0,ts:1};"
             "data.t_eau00[%s]={value:null,cat:null,k:'number',m:0,ts:1};"
             "renderTracker();true" % (J(jr(4)), J(jr(5))))
        r.check('une note abimee ne bloque ni les chiffres ni la courbe',
                pg.stats()[2:] == avant and b.ev(
                    "document.querySelectorAll('#curve .cv-pt').length") == 3,
                pg.stats())
        b.ev("delete data.t_eau00[%s];delete data.t_eau00[%s];renderTracker();true"
             % (J(jr(4)), J(jr(5))))

        print('[Image a exporter]')
        b.ev("window.JustDoExport.tracker=function(i){window.__x=i;};true")
        pg.va('custom')
        b.wait(0.4)
        pg.clic('#export-btn')
        x = b.ev("[window.__x.title,window.__x.color,window.__x.stats.map("
                 "function(s){return s.val;})]")
        r.check('nom, couleur et chiffres du tableau', x[0] == 'Code de la route'
                and x[1] == '#6c8cff' and x[2][2] == '36/40', x)

        print('[Bilan de la semaine]')
        lundi = AUJ - datetime.timedelta(days=1 + (AUJ - datetime.timedelta(
            days=1)).weekday())
        b.ev("window.JustDoBilan.open(%s);true" % J(lundi.isoformat()))
        b.wait(0.6)
        x = pg.liste('.bl-trk li')
        r.check('une ligne par tableau note cette semaine-la', len(x) == 3 and
                x[0].startswith('Code de la route') and '/7 jours' in x[0] and
                'moyenne' in x[0] and x[1].startswith('Lecture') and
                'verres' in x[2], x)
        b.ev("(function(){var i=Array.from(document.querySelectorAll('.bl-s'))"
             ".findIndex(function(s){return s.querySelector('.bl-trk');});"
             "window.__n=i;return true;})()")
        for _ in range(b.ev('window.__n') or 0):
            b.key('ArrowRight', 'ArrowRight', 39)
            b.wait(0.15)
        b.wait(0.9)
        b.shot('tableaux-3-bilan')
        b.key('Escape', 'Escape', 27)

if partie(3):
    with Page() as pg:
        b = pg.b
        print('[Un premier tableau, avec une idee]')
        r.check('bouton du menu', pg.liste('#trk-add') == ['+ Nouveau tableau'] and
                not b.ev("document.querySelector('#trk-add').disabled"))
        pg.clic('#trk-add')
        x = pg.liste(C + '[data-idea]')
        r.check('des idees toutes pretes', x == [
            'Lecture', 'Code de la route', 'Eau', 'Anglais',
            "Pas d'écran après 22 h"], x)
        pg.clic(C + '[data-idea="0"]')
        r.check('un toucher remplit la fenetre', pg.val('#cf-name') == 'Lecture'
                and text(b, '#cg-v') == '30 min' and
                has(b, C + '[data-ico="book"].on') and
                has(b, C + '[data-col="#f2c14e"].on'))
        v = []
        for g in (1, 1, 1, -1, -1, -1, -1, -1):
            pg.clic(C + '[data-g="%d"]' % g, 0.02)
            v.append(text(b, '#cg-v'))
        r.check('objectif de 15 min en 15 min, puis de 30 en 30', v == [
            '45 min', '1 h', '1 h 30', '1 h', '45 min', '30 min', '15 min',
            '15 min'], v)
        pg.clic(C + '[data-g="1"]')
        pg.enregistre()
        u = pg.trk()
        L = u[0]['id']
        r.check('cree et ouvert', len(u) == 1 and L.startswith('t_') and
                u[0]['goal'] == 0.5 and text(b, '#page-title') == 'Lecture' and
                pg.menu() == ['Lecture'] and
                has(b, '#custom-nav .nav-item.active'), u)
        pg.saisie()
        r.check('saisie en heures : 15 min, 30 min, 45 min', pg.liste(
            '#e-presets .e-pre') == ['15 min', '30 min', '45 min'] and
            not vis(b, '#e-num-w') and text(b, '#e-val') == '30 min')
        pg.clic('#e-save', 0.4)
        n = pg.notes(L)[jr(0)]
        r.check('note en heures', [n['value'], n['k']] == [.5, 'hours'] and
                'c-g' in pg.classe(0), n)

        print('[En nombre, a la main]')
        pg.clic('#trk-add')
        r.check('une idee deja prise n\'est plus proposee',
                'Lecture' not in pg.liste(C + '[data-idea]'))
        fill(b, '#cf-name', 'Pages lues')
        r.check('l\'icone suit le nom', has(b, C + '[data-ico="book"].on'))
        pg.clic(C + '[data-ico="star"]')
        pg.clic(C + '[data-type="number"]')
        r.check('le nom et l\'icone choisis restent', pg.val('#cf-name') ==
                'Pages lues' and has(b, C + '[data-ico="star"].on') and
                has(b, C + '[data-mode="qty"].on'))
        fill(b, '#cf-unit', 'pages')
        for v, msg in (('0', 'plus grand que 0'), ('', 'plus grand que 0'),
                       ('dix', 'plus grand que 0')):
            fill(b, '#cf-qGoal', v)
            pg.enregistre()
            r.check('objectif « %s » : refuse, avec un message' % v,
                    msg in text(b, '#cfg-err') and len(pg.trk()) == 1 and
                    has(b, '#cf-qGoal.bad'), text(b, '#cfg-err'))
        fill(b, '#cf-qGoal', '20')
        r.check('le message part, les couleurs s\'expliquent',
                not vis(b, '#cfg-err') and nb(text(b, '#cfg-tip')) ==
                'Vert à partir de 20 pages, jaune à partir de 10, rouge en '
                'dessous.', nb(text(b, '#cfg-tip')))
        pg.clic(C + '[data-mode="score"]')
        fill(b, '#cf-sGoal', '50')
        fill(b, '#cf-sMax', '40')
        pg.enregistre()
        r.check('score vise plus haut que le maximum : refuse',
                'ne peut pas dépasser 40' in nb(text(b, '#cfg-err')) and
                len(pg.trk()) == 1, text(b, '#cfg-err'))
        fill(b, '#cf-sMax', '')
        pg.enregistre()
        r.check('sans maximum : refuse', 'sur combien' in text(b, '#cfg-err') and
                len(pg.trk()) == 1, text(b, '#cfg-err'))
        pg.clic(C + '[data-mode="qty"]')
        r.check('retour a une quantite : 20 pages', pg.val('#cf-qGoal') == '20'
                and pg.val('#cf-unit') == 'pages')
        pg.enregistre()
        u = pg.trk()
        r.check('cree', len(u) == 2 and [u[1][k] for k in (
            'name', 'type', 'goal', 'max', 'unit', 'icon')] == [
            'Pages lues', 'number', 20, None, 'pages', 'star'], u[-1])

        print('[Sans nom, ou avec du code dans le nom]')
        for _ in range(2):
            pg.clic('#trk-add')
            pg.clic(C + '[data-type="binary"]')
            pg.enregistre()
        r.check('« Mon tableau », puis « Mon tableau 2 »', pg.menu()[2:] == [
            'Mon tableau', 'Mon tableau 2'], pg.menu())
        cs = [x['color'] for x in pg.trk()]
        r.check('chacun a sa couleur', len(set(cs)) == 4, cs)
        pg.saisie()
        r.check('oui / non : rien a remplir', not vis(b, '#e-val-wrap'))
        pg.clic('#e-save', 0.4)
        n = list(pg.notes(pg.trk()[3]['id']).values())
        r.check('fait aujourd\'hui', len(n) == 1 and n[0]['value'] == 1 and
                n[0]['k'] == 'binary' and 'c-s' in pg.classe(0), n)
        pg.clic('#trk-add')
        fill(b, '#cf-name', '<b id="xx">a</b>')
        pg.enregistre()
        r.check('le nom reste du texte', pg.menu()[4] == '<b id="xx">a</b>' and
                not has(b, '#xx'), pg.menu())

        print('[Pas plus de 5]')
        r.check('bouton du menu desactive', text(b, '#trk-add') ==
                '5 tableaux au maximum' and
                b.ev("document.querySelector('#trk-add').disabled"))
        b.ev("window.justdoApp.newTracker();true")
        r.check('la fenetre ne s\'ouvre pas', not has(b, 'dialog[open]'))
        pg.va('home')
        t = b.ev("Array.from(document.querySelectorAll('#home-view .home-app'))"
                 ".map(function(e){return e.innerText;})")
        r.check('accueil : une tuile par tableau, sans « Nouveau tableau »',
                sum('Pages lues' in x or 'Mon tableau' in x or 'Lecture' in x or
                    '<b id' in x for x in t) == 5 and
                not any('Nouveau tableau' in x for x in t) and
                not has(b, '#xx'), t)
        r.check('... avec les 7 derniers jours', 'Lecture\n30 min' in [nb(x) for x in t]
                and 'Pages lues\nrien encore' in t and b.ev(
                    "document.querySelectorAll('#home-view [data-home=\"%s\"] .hm-wk i')"
                    ".length" % L) == 7, t)

        print('[Noter depuis l\'accueil]')
        P2 = pg.trk()[1]['id']
        r.check('ce qui est deja note n\'est plus propose',
                not has(b, '.hm-log-c[data-log="%s"]' % L) and
                has(b, '.hm-log-c[data-log="%s"]' % P2) and
                'Lecture 30 min' in nb(text(b, '.hm-done')), text(b, '.hm-done'))
        pg.clic('.hm-log-c[data-log="%s"]' % P2, 0.6)
        r.check('un toucher ouvre la saisie du bon tableau',
                has(b, '#entry-dlg[open]') and text(b, '#e-title') == 'Pages lues')
        pg.ecrit('25')
        pg.clic('#e-save', 0.5)
        r.check('note', pg.notes(P2)[jr(0)]['value'] == 25)

        print('[Modifier]')
        pg.va(L)
        pg.clic('#filters [data-act="custom"]')
        fill(b, '#cf-name', 'Lire')
        pg.clic(C + '[data-col="#ff6b6b"]')
        pg.enregistre()
        r.check('nom et couleur changes, notes gardees', pg.menu()[0] == 'Lire'
                and pg.trk()[0]['color'] == '#ff6b6b' and
                text(b, '#page-title') == 'Lire' and
                pg.notes(L)[jr(0)]['value'] == .5 and
                pg.trk()[0]['ts'] > pg.trk()[0]['at'])
        pg.clic('#filters [data-act="custom"]')
        fill(b, '#cf-name', 'Non')
        pg.clic(C + '[data-act="cancel"]')
        r.check('Annuler ne change rien', pg.menu()[0] == 'Lire')

        print('[Supprimer]')
        pg.va(P2)
        pg.clic('#filters [data-act="custom"]')
        pg.clic(C + '[data-act="cdel"]')
        r.check('une confirmation, avec ce qui sera efface',
                len(pg.trk()) == 5 and 'son jour noté' in text(
                    b, C + '[data-act="cdel"]'), text(b, C + '[data-act="cdel"]'))
        pg.clic(C + '[data-act="cdel"]', 0.6)
        x = b.ev("JSON.parse(localStorage.getItem('justdo-data-deleted'))")
        r.check('supprime, avec ses notes', len(pg.trk()) == 4 and
                pg.notes(P2) is None and P2 in pg.cfg()['trkDel'] and
                P2 + '|' + jr(0) in x and 'Pages lues' not in pg.menu())
        r.check('retour a Sommeil, une place est libre', b.ev("curView") ==
                'sleep' and text(b, '#trk-add') == '+ Nouveau tableau')
        r.check('les autres n\'ont pas bouge', pg.notes(L)[jr(0)]['value'] == .5)

if partie(4):
    d = {'custom': {jr(i): note(25 + i % 9, 'number', m=40) for i in range(1, 30)},
         't_eau00': {jr(i): note(3 + i % 5, 'number', m=0) for i in range(1, 9)},
         't_lecture': {jr(i): note(.5, 'hours') for i in range(1, 9)}}
    cfg5 = {'sessions': SES, 'trackers': CINQ, 'trkDel': {},
            'custom': dict(CODE, type='binary', goal=2), 'ts': TS}
    LARGE = "document.documentElement.scrollWidth"
    with Page(390, 844, True, cfg=cfg5, data=d) as pg:
        b = pg.b
        print('[Telephone : tous les tableaux dans l\'onglet Suivi]')
        pg.clic('#tabbar [data-go="habit"]', 0.6)
        x = pg.liste('#trk-sw .ts-b')
        r.check('les 8 tableaux en haut, pas de + (5 au maximum)',
                vis(b, '#trk-sw') and x == ['Sommeil', 'Sport', 'Productivité'] +
                [c['name'] for c in CINQ], x)
        pg.clic('#trk-sw [data-v="t_eau00"]', 0.7)
        g = b.ev("(function(){var c=document.querySelector('#trk-sw .on')"
                 ".getBoundingClientRect();return [c.left,c.right];})()")
        r.check('un toucher change de tableau, son nom reste visible',
                text(b, '#page-title') == 'Eau' and g[0] >= 0 and g[1] <= 390, g)
        pg.clic('#tabbar [data-go="home"]', 0.5)
        pg.clic('#tabbar [data-go="habit"]', 0.6)
        r.check('l\'onglet revient au dernier tableau', b.ev("curView") == 't_eau00')
        y = b.ev("(function(){var c=document.querySelector('#trk-sw')"
                 ".getBoundingClientRect();return c.top+c.height/2;})()")
        b.swipe(300, y, 60, y)
        b.wait(0.5)
        r.check('glisser dessus ne change pas d\'onglet', b.ev("curView") == 't_eau00')
        y = b.ev("(function(){var c=document.querySelector('.cv-box');"
                 "c.scrollIntoView({block:'center'});var q=c.getBoundingClientRect();"
                 "return q.top+q.height/2;})()")
        b.swipe(300, y, 60, y)
        b.wait(0.4)
        r.check('glisser sur la courbe non plus, et montre une valeur',
                b.ev("curView") == 't_eau00' and
                b.ev("!document.querySelector('.cv-tip').hidden"))

        print('[Telephone : le clavier ne s\'ouvre pas tout seul]')
        pg.saisie()
        r.check('saisie', b.ev("document.activeElement.tagName") != 'INPUT')
        pg.ferme()
        for i in ('custom', 't_eau00'):
            pg.va(i)
            pg.clic('#filters [data-act="custom"]')
            g = b.ev("(function(){var c=document.querySelector('#cfg-body .dlg-actions "
                     ".primary').getBoundingClientRect();return [c.top,c.bottom,"
                     "innerHeight,document.activeElement.tagName];})()")
            r.check('reglages : Enregistrer est visible sans defiler',
                    0 < g[0] and g[1] <= g[2] and g[3] != 'INPUT', g)
            pg.ferme()

        print('[Telephone : rien ne deborde]')
        x = {}
        for v in ['home', 'custom', 't_lecture', 't_eau00', 't_ecran', 'prog']:
            pg.va(v)
            x[v] = b.ev(LARGE)
        r.check('toutes les pages font 390 px', set(x.values()) == {390}, x)
        # de 8 a 4 pastilles « a noter » : la derniere ligne est toujours pleine
        x = {}
        for k in range(5):
            if k:
                b.ev("(function(){data[%s]=data[%s]||{};data[%s][%s]={value:1,cat:null,"
                     "ts:Date.now()};saveData();return true;})()"
                     % ((J(['sleep', 'gym', 'prod', 'custom'][k - 1]),) * 3 + (J(jr(0)),)))
            pg.va('home')
            x[8 - k] = b.ev("""(function(){
              var g=document.querySelector('.hm-log-g'), q=g.getBoundingClientRect();
              var c=Array.from(g.children).map(function(e){return e.getBoundingClientRect();});
              var m=Math.max.apply(null,c.map(function(e){return e.bottom;}));
              return [g.children.length, Math.round(q.right-Math.max.apply(null,
                c.filter(function(e){return Math.abs(e.bottom-m)<2;})
                 .map(function(e){return e.right;})))];})()""")
        r.check('de 8 a 4 pastilles : la derniere ligne est pleine',
                all(v == [k, 0] for k, v in x.items()), x)
        b.shot('tableaux-4-telephone')

    print('[Petit ecran : 320 px]')
    with Page(320, 640, True, cfg=cfg5, data=d) as pg:
        x = {}
        for v in ['home', 'custom', 't_eau00', 't_ecran']:
            pg.va(v)
            x[v] = pg.b.ev(LARGE)
        r.check('rien ne deborde', set(x.values()) == {320}, x)
        pg.va('custom')
        pg.clic('#filters [data-act="custom"]')
        g = pg.b.ev("[document.querySelector('#cfg-dlg').scrollWidth,"
                    "document.querySelector('#cfg-dlg').clientWidth]")
        r.check('la fenetre non plus', g[0] <= g[1], g)

    print('[Ordinateur, en anglais]')
    with Page(lang='en') as pg:
        b = pg.b
        r.check('pas de barre des tableaux : le menu suffit',
                b.ev("setView('sleep');true") and not vis(b, '#trk-sw'))
        pg.clic('#trk-add')
        x = pg.liste(C + '[data-idea]')
        r.check('idees en anglais', x == ['Reading', 'Driving theory', 'Water',
                                          'Languages', 'No screen after 10 pm'], x)
        pg.clic(C + '[data-idea="1"]')
        r.check('43 sur 50', pg.val('#cf-sGoal') == '43' and
                pg.val('#cf-sMax') == '50' and 'Green from 43/50' in
                text(b, '#cfg-tip'), text(b, '#cfg-tip'))
        pg.enregistre()
        for v in ('41.5', '45'):
            pg.saisie()
            r.check('« %s » accepte' % v, pg.ecrit(v)[2])
            pg.clic('#e-save', 0.4)
        r.check('chiffres et courbe en anglais', pg.stats()[2:] == [
            '45/50 Best score', '43.3/50 Average'] and
            'Your progress' in text(b, '#curve') and
            'Goal: 43/50' in text(b, '#curve'), pg.stats())
        pg.saisie()
        x = pg.ecrit('51')
        r.check('message en anglais', x[1] == 'This score goes from 0 to 50.', x)
        x = b.ev("[[1,'glasses'],[1,'pages'],[1.5,'pages'],[1,'glass'],[1,'boxes']]"
                 ".map(function(u){return fmtQ(u[0],0,u[1]);})")
        r.check('unites en anglais', [nb(y) for y in x] == [
            '1 glass', '1 page', '1.5 pages', '1 glass', '1 box'], x)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
