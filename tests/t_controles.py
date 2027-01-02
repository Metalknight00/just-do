# @parties-6
# Controles et examens (v1.9.0, puis v1.11.0) : saisie, revisions placees dans
# les moments libres avec quoi faire, chapitres, partiel et oral, seances
# manquees replacees, fiche « où j'en suis », accueil, « Alors, ce contrôle ? »,
# semaine et mois, rappels, agenda, image, mode Liste, telephone, anglais ;
# partie 6 : l'ajout en deux etapes (v1.17.0).
# La page croit etre le lundi 4 janvier 2027 (la rentree) a 15:00, avec un
# emploi du temps de lycee et des plages de concentration proposees par
# l'appli (auto : une revision peut prendre leur place).
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, DEPART_FAIT, FETE_VUE, PUSH_ABO, SB_URL, click,
                    fill, has, horloge_le, mock_supabase, partie, plan,
                    regle, sb_calls, text)

P = '#plan-view '
r = Report()
errs = []
SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}


def mn(h):
    return int(h[:-3]) * 60 + int(h[-2:])


COURS = [
    (0, '08:00', '10:00', 'Mathématiques', 'B12'),
    (0, '13:30', '15:30', 'Histoire-Géo', 'C1'),
    (1, '09:00', '11:00', 'Physique-Chimie', 'Labo 2'),
    (1, '14:00', '16:00', 'EPS', 'Gymnase'),
    (2, '08:00', '10:00', 'SVT', 'Labo 1'),
    (2, '10:15', '12:15', 'Mathématiques', 'B12'),
    (3, '08:00', '09:00', 'Anglais', 'A7'),
    (3, '10:00', '12:00', 'Mathématiques', 'B12'),
    (3, '13:30', '17:30', 'NSI', 'Info 1'),
    (4, '08:00', '10:00', 'Français', 'A3'),
    (4, '13:30', '14:30', 'EMC', 'C1')]
FOCUS = 'Plage de concentration'
JOURNEE = [
    (0, 'travel', 'Trajet retour', '15:30', '15:50'),
    (0, 'sport', 'Sport', '16:15', '17:15'),
    (0, 'prod', FOCUS, '17:30', '19:00'),
    (1, 'prod', FOCUS, '16:35', '18:05'),
    (2, 'meal', 'Déjeuner', '12:45', '13:45'),
    (2, 'prod', FOCUS, '14:00', '15:30'),
    (2, 'sport', 'Sport', '17:30', '18:30'),
    (3, 'travel', 'Trajet retour', '17:30', '17:50'),
    (3, 'prod', FOCUS, '18:05', '19:05'),
    (4, 'prod', FOCUS, '15:05', '16:35'),
    (5, 'sport', 'Sport', '10:30', '11:30')
] + [(d, 'meal', 'Dîner', '19:30', '20:15') for d in range(7)]


def lycee(**k):
    """Planning d'un lyceen, au format de l'appli."""
    week = [[] for _ in range(7)]
    for i, (d, typ, titre, s, e) in enumerate(JOURNEE):
        x = {'id': 's%d' % i, 'type': typ, 'title': titre, 'start': mn(s),
             'end': mn(e), 'gen': True}
        if typ == 'prod':
            x['auto'] = True
        week[d].append(x)
    return dict({
        'version': 2, 'wk': 1, 'mode': 'plan', 'updated': 1, 'agenda': {},
        'config': {'wake': '06:45', 'sleep': '23:00', 'dinner': '19:30',
                   'travel': 20, 'sportCount': 3, 'focusMax': 2,
                   'holiZone': 'Zone C', 'hobbies': []},
        'timetable': {'source': 'manual', 'updated': 1, 'classes': [
            {'id': 'k%d' % i, 'day': d, 'start': mn(s), 'end': mn(e),
             'subject': m, 'room': salle, 'color': ''}
            for i, (d, s, e, m, salle) in enumerate(COURS)]},
        'routine': week}, **k)


def controle(matiere='Mathématiques', date='2027-01-14', code='maths', **k):
    """Un controle deja note, sans passer par la fenetre."""
    return dict({'id': 'ex_' + code, 'kind': 'test', 'subject': matiere,
                 'topic': '', 'date': date, 'start': None, 'end': None,
                 'offs': [7, 3, 1], 'dur': 45, 'ts': 1}, **k)


def seance(code, n, start=None, end=None, **k):
    return dict({'id': 'rv_%s_%d' % (code, n), 'title': 'Révision ' + code,
                 'cat': 'prod', 'done': False, 'struck': False,
                 'start': start and mn(start), 'end': end and mn(end)}, **k)


TELE = r"""
(function () {
  var ou = URL.createObjectURL;
  URL.createObjectURL = function (o) {
    if (o && o.type && o.type.indexOf('calendar') >= 0)
      o.text().then(function (t) { window.__ics = t; });
    return ou.call(URL, o);
  };
  var oc = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download) oc.call(this);
  };
})();
"""


class Page:
    """Un navigateur neuf : date et heure choisies, planning deja enregistre."""

    def __init__(self, p=None, jour='2027-01-04', heure='15:00', tel=False,
                 lang='fr', extra='', vue='plan'):
        w, h = (390, 844) if tel else (1280, 900)
        self.b = b = Browser(w, h)
        mock_supabase(b)
        ho = horloge_le(jour)
        assert ho.count(', 15, 0, 0)') == 1
        ho = ho.replace(', 15, 0, 0)', ', %d, %d, 0)' % divmod(mn(heure), 60))
        for src in (ho, PUSH_ABO, TELE):
            b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
        if tel:
            b.mobile(w, h)
        b.goto(URL)
        b.ev("localStorage.setItem('justdo-lang',%s);"
             "localStorage.setItem('justdo-seen-version','9.9.9');"
             "localStorage.setItem('__permAnswer','granted');%s%s;true"
             % (J(lang), DEPART_FAIT + FETE_VUE + (
                 "localStorage.setItem('justdo-discipline-plan',%s);"
                 % J(J(p or lycee()))), extra or '0'))
        b.reload()
        b.wait(0.7)
        b.ev("setView(%s);true" % J(vue))
        b.wait(0.35)

    def __enter__(self):
        return self

    def __exit__(self, *a):
        errs.extend(self.b.errors)
        self.b.close()

    def lignes(self):
        """Apercu des revisions dans la fenetre."""
        return [x.split('\n') for x in self.b.ev(
            "Array.from(document.querySelectorAll('dialog[open] [data-x=plan] li'))"
            ".map(function(x){return Array.from(x.children).map(function(y){"
            "return y.textContent;}).join('\\n')||x.textContent;})")]

    def ouvre(self, matiere=None, date=None, chapitre=None, forme=None):
        b = self.b
        click(b, P + '[data-act="exAdd"]')
        b.wait(0.2)
        if forme:
            click(b, 'dialog[open] [name="kind"][value="%s"]' % forme)
        for nom, v in (('subject', matiere), ('date', date), ('topic', chapitre)):
            if v:
                fill(b, 'dialog[open] [name="%s"]' % nom, v)
        b.wait(0.1)

    def fiche(self, n=0):
        """Touche le n-ieme controle de la barre : « où j'en suis »."""
        self.b.ev("document.querySelectorAll('#plan-view .pl-exc')[%d].click();true" % n)
        self.b.wait(0.25)

    def modifie(self, n=0):
        self.fiche(n)
        click(self.b, 'dialog[open] [data-x="edit"]')
        self.b.until("!!document.querySelector('dialog[open] [name=subject]')", 3)
        self.b.wait(0.1)

    def suite(self):
        """Le bouton du bas : « Continuer », puis « Mettre au planning »."""
        self.b.ev("(function(){var f=document.querySelector('dialog[open] form');if(f) f.requestSubmit();"
                  "return true;})()")
        self.b.wait(0.35)

    def enregistre(self):
        """Passe les etapes, jusqu'a ce que la fenetre soit fermee."""
        self.suite()
        if has(self.b, 'dialog[open].pl-exdlg'):
            self.suite()

    def toast(self):
        """Dernier message, puis le retire ; « bouton » clique dessus."""
        return text(self.b, '.jd-toast').replace('\xa0', ' ')

    def toast_bouton(self):
        click(self.b, '.jd-toast button')
        self.b.wait(0.3)

    def revisions(self):
        """{jours avant prevus: (date, debut)} des revisions enregistrees."""
        out = {}
        for k, l in (plan(self.b)['agenda'] or {}).items():
            for x in l:
                if x['id'].startswith('rv_'):
                    out[int(x['id'].rsplit('_', 1)[1])] = (
                        k[5:], x['start'] is not None and
                        '%02d:%02d' % divmod(x['start'], 60))
        return out

    def jour(self, k):
        self.b.ev("(function(){var v=document.querySelector('#plan-view "
                  "[data-act=\"view\"][data-v=\"month\"]');v.click();return true;})()")
        self.b.wait(0.25)
        click(self.b, P + '.pl-mcell[data-k="%s"]' % k)
        self.b.wait(0.4)

    def frise(self):
        """La journee : [heure, fin, titre, detail, controle, jours restants]."""
        return [[nb(y) for y in x] for x in self.b.ev(
            "Array.from(document.querySelectorAll('#plan-view .pl-ev')).map("
            "function(e){var q=function(s){var x=e.querySelector(s);"
            "return x?x.textContent:'';};return [q('.pl-ev-time b'),"
            "q('.pl-ev-time span'),q('.pl-ev-title'),q('.pl-ev-sub'),"
            "q('.pl-ev-ex'),q('.pl-task-x')];})")]


def nb(s):
    return (s or '').replace('\xa0', ' ')


def rappels(pg, cours=False):
    """Active les rappels par la fenetre et rend la liste envoyee au serveur."""
    b = pg.b
    click(b, P + '[data-act="remind"]')
    b.wait(0.25)
    b.ev("(function(){var f=document.querySelector('dialog[open] form');"
         "if(!f.elements.on.checked) f.elements.on.click();"
         "f.elements['k-school'].checked=%s;f.requestSubmit();return true;})()"
         % ('true' if cours else 'false'))
    b.until("JSON.parse(sessionStorage.getItem('__sb')||'[]').some("
            "function(c){return c.path==='/rest/v1/rpc/push_plan_set' && "
            "JSON.parse(c.body).p_events.length>0;})", 10)
    return envois(b)[-1]


def envois(b):
    return [json.loads(c['body'])['p_events'] for c in sb_calls(b)
            if c['path'] == '/rest/v1/rpc/push_plan_set'] or [[]]


COMPTE = "localStorage.setItem('justdo-auth-session',%s)" % J(J(SESSION))

if partie(1):
    print('[Rien de note]')
    with Page() as pg:
        b = pg.b
        r.check('bouton « J\'ai un contrôle », et ce qu\'il fait', nb(text(
            b, P + '.pl-exbar')) == 'J\'ai un contrôle' and 'Tes révisions se placent' in
            b.ev("document.querySelector('#plan-view .pl-exadd').title"),
            text(b, P + '.pl-exbar'))
        r.check('accueil : ni carte ni compte a rebours de controle', b.ev(
            "setView('home');!document.querySelector('.ex-card,[data-cd^=\"ex:\"]')"))
        b.ev("setView('plan');true")
        b.wait(0.3)

        print('[La fenetre]')
        pg.ouvre()
        sub = b.ev("Array.from(document.querySelectorAll('dialog[open] [data-sub]'))"
                   ".map(function(x){return x.dataset.sub;})")
        r.check('matieres de l\'emploi du temps, la plus presente d\'abord',
                sub[0] == 'Mathématiques' and len(sub) == 9, sub)
        r.check('sans date : pas encore de revision',
                'Choisis la date' in pg.lignes()[0][0], pg.lignes())
        click(b, 'dialog[open] [data-sub="Mathématiques"]')
        b.wait(0.1)
        nx = b.ev("Array.from(document.querySelectorAll('dialog[open] [data-day]'))"
                  ".map(function(x){return x.dataset.day.slice(5);})")
        r.check('« Prochains cours » de cette matiere', nx == [
            '01-06', '01-07', '01-11', '01-13', '01-14', '01-18'], nx)
        click(b, 'dialog[open] [data-day="2027-01-14"]')
        b.wait(0.15)
        r.check('jour choisi : en couleur et a l\'ecran', b.ev(
            "(function(){var r=document.querySelector('dialog[open] [data-x=next]'),"
            "o=r.querySelector('.on');if(!o||o.dataset.day!=='2027-01-14') return false;"
            "var a=o.getBoundingClientRect(),z=r.getBoundingClientRect();"
            "return a.left>=z.left-1 && a.right<=z.right+1;})()"))
        r.check('l\'heure du cours se met toute seule', b.ev(
            "(function(){var e=document.querySelector('dialog[open] form').elements;"
            "return [e.timed.checked,e.start.value,e.end.value];})()") ==
            [True, '10:00', '12:00'])
        r.check('« dans 10 jours »', 'Jeudi 14 janvier, dans 10 jours' ==
                text(b, 'dialog[open] [data-x=when]'), text(b, 'dialog[open] [data-x=when]'))
        attendu = [
            ['Jeu. 7 janvier', '18:05 – 18:50', '7 jours avant', 'Refaire le cours de mémoire'],
            ['Lun. 11 janvier', '17:30 – 18:15', '3 jours avant', 'Exercices, cours fermé'],
            ['Mer. 13 janvier', '14:00 – 14:30', 'la veille', 'Relire tes erreurs']]
        r.check('apercu : 7, 3 et 1 jours avant, apres les cours, avec quoi faire',
                pg.lignes() == attendu, pg.lignes())
        fill(b, 'dialog[open] [name="topic"]', 'Fonctions')
        b.shot('controles-1-fenetre')
        pg.suite()
        r.check('rien n\'est enregistre avant le bouton du bas',
                not plan(b).get('exams') and not plan(b)['agenda'] and
                text(b, 'dialog[open] [type=submit]') == 'Mettre au planning',
                text(b, 'dialog[open] [type=submit]'))
        pg.enregistre()

        print('[Enregistre]')
        ex = plan(b)['exams']
        r.check('le controle est garde', len(ex) == 1 and [ex[0][k] for k in (
            'kind', 'form', 'subject', 'chap', 'topic', 'date', 'start', 'end', 'offs',
            'dur', 'res')] ==
            ['test', '', 'Mathématiques', ['Fonctions'], 'Fonctions', '2027-01-14', 600,
             720, [7, 3, 1], 45, ''], ex)
        r.check('les 3 revisions sont celles de l\'apercu', pg.revisions() == {
            7: ('01-07', '18:05'), 3: ('01-11', '17:30'), 1: ('01-13', '14:00')},
            pg.revisions())
        r.check('message', 'Contrôle de Mathématiques : 3 révisions placées, la première '
                'jeu. 7 janvier à 18:05' in pg.toast(), pg.toast())
        r.check('barre : jours restants, matiere, seances faites', nb(text(
            b, P + '.pl-exc')).split('\n') == ['J-10', 'Mathématiques', '0/3'],
            text(b, P + '.pl-exc'))
        lab = nb(b.ev("document.querySelector('#plan-view .pl-exc').getAttribute("
                      "'aria-label')"))
        r.check('... et, en toutes lettres, la prochaine seance', lab ==
                'Contrôle de Mathématiques, dans 10 jours. Révisions 0/3 · '
                'prochaine : jeu. 7 janvier à 18:05', lab)
        pg.toast_bouton()
        fr = pg.frise()
        r.check('« Voir » : le jour de la premiere revision, dans la frise',
                ['18:05', '18:50', 'Révision Mathématiques : Fonctions',
                 '45 min · refaire le cours de mémoire · séance 1 sur 3', '', 'J-7']
                in fr, fr)
        r.check('... a la place de la plage de concentration', not any(
            x[0] == '18:05' and 'Révision' not in x[2] for x in fr))
        b.shot('controles-2-jour')
        pg.jour('2027-01-11')
        fr = pg.frise()
        # depuis la 1.14.0, elle propose une matiere au lieu de son nom
        r.check('plage plus longue : elle garde le reste (18:15 – 19:00)',
                ['18:15', '19:00', 'Physique-Chimie'] in [x[:3] for x in fr], fr)
        pg.jour('2027-01-14')
        fr = pg.frise()
        r.check('jour J : le cours annonce le controle', [
            x[4] for x in fr if x[2] == 'Mathématiques'] == ['Contrôle · Fonctions'], fr)
        jj = nb(text(b, P + '.pl-exday')).split('\n')
        r.check('jour J : bandeau en haut de la journee', jj == [
            'Contrôle de Mathématiques', 'Fonctions', 'dans 10 jours · 10:00'], jj)

        print('[Semaine, mois, accueil]')
        click(b, P + '[data-act="view"][data-v="week"]')
        b.wait(0.3)
        w = b.ev("(function(){var c=Array.from(document.querySelectorAll("
                 "'#plan-view .pl-wcol'));return c.map(function(x){"
                 "var e=x.querySelector('.pl-wexam');return e?e.textContent:'';});})()")
        r.check('semaine : le controle en haut du jeudi', [nb(x) for x in w] == [
            '', '', '', 'Contrôle de Mathématiques', '', '', ''], w)
        r.check('semaine : elle tient dans la page (elle defile au besoin)', b.ev(
            "(function(){var v=document.querySelector('#plan-view');"
            "return v.scrollWidth<=v.clientWidth;})()"))
        b.shot('controles-3-semaine')
        click(b, P + '[data-act="view"][data-v="month"]')
        b.wait(0.3)
        m = b.ev("Array.from(document.querySelectorAll('#plan-view .pl-mcell.is-exam'))"
                 ".map(function(x){return x.dataset.k;})")
        r.check('mois : le 14 est marque, et la legende le dit', m == ['2027-01-14']
                and 'Contrôle' in text(b, P + '.pl-month'), m)
        up = b.ev("Array.from(document.querySelectorAll('#plan-view .pl-uptask .pl-task-t'))"
                  ".map(function(x){return Array.from(x.childNodes).map(function(y){"
                  "return y.textContent;});})")
        rv = 'Révision Mathématiques : Fonctions'
        r.check('mois : « À venir » : 3 revisions, avec quoi faire, puis le controle', [
            [nb(y) for y in x] for x in up] == [
                [rv, 'Refaire le cours de mémoire'], [rv, 'Exercices, cours fermé'],
                [rv, 'Relire tes erreurs'], ['Contrôle de Mathématiques · Fonctions']], up)
        b.shot('controles-4-mois')
        b.ev("setView('home');true")
        b.wait(0.5)
        h = nb(text(b, '#hm-cd-slot'))
        r.check('accueil : « J-10 · Contrôle de Mathématiques · Révisions 0/3 »', all(
            x in h for x in ('J-10', 'Contrôle de Mathématiques', 'Révisions 0/3')) and
            not has(b, '.ex-card'), h)
        b.shot('controles-5-accueil')
        click(b, '#hm-cd-slot [data-cd^="ex:"]')
        b.wait(0.4)
        r.check('... un toucher ouvre « où j\'en suis »', has(b, 'dialog[open].ex-dlg') and
                nb(text(b, 'dialog[open] h3')) == 'Contrôle de Mathématiques')
        click(b, 'dialog[open] [data-x="ok"]')
        b.wait(0.2)
        b.ev("setView('plan');true")
        b.wait(0.3)

        print('[Matiere ecrite a la main]')
        click(b, P + '[data-act="mode"][data-v="list"]')
        b.wait(0.3)
        click(b, P + '[data-act="mode"][data-v="plan"]')
        b.wait(0.3)
        pg.jour('2027-01-05')
        pg.ouvre('ds de maths', '2027-01-20')
        r.check('« ds de maths » : reconnue, cours du mercredi 10:15', b.ev(
            "document.querySelector('dialog[open] [name=start]').value") == '10:15')
        pg.enregistre()
        r.check('... enregistree « Maths »', [x['subject'] for x in
                plan(b)['exams']] == ['Mathématiques', 'Maths'],
                [x['subject'] for x in plan(b)['exams']])

    print('[Noms d\'un emploi du temps importe (Pronote)]')
    noms = [(0, 'MATHEMATIQUES'), (1, 'MATHS EXPERTES'), (2, 'SCIENCES VIE & TERRE'),
            (3, 'ED.PHYSIQUE & SPORT.'), (4, 'PHYSIQUE-CHIMIE'), (0, 'MATHEMATIQUES'),
            (1, 'ENS. SCIENTIFIQUE'), (2, 'ENSEIGNEMENT MORAL & CIVIQUE')]
    cl = [{'id': 'n%d' % i, 'day': d, 'start': 480 + 60 * i, 'end': 540 + 60 * i,
           'subject': n, 'room': '', 'color': ''} for i, (d, n) in enumerate(noms)]
    with Page(lycee(timetable={'source': 'ics', 'updated': 1, 'classes': cl})) as pg:
        b = pg.b
        pg.ouvre()
        vu = {}
        for m in ('maths', 'Spé maths', 'Maths expertes', 'svt', 'eps', 'Physique',
                  'Enseignement scientifique', 'EMC', 'Musique'):
            fill(b, 'dialog[open] [name="subject"]', m)
            j = b.ev("(document.querySelector('dialog[open] .is-cours [data-day]')||"
                     "{dataset:{day:''}}).dataset.day")
            vu[m] = j[5:]
        r.check('chaque matiere tombe sur son propre cours', vu == {
            'maths': '01-11', 'Spé maths': '01-11', 'Maths expertes': '01-05',
            'svt': '01-06', 'eps': '01-07', 'Physique': '01-08',
            'Enseignement scientifique': '01-05', 'EMC': '01-06', 'Musique': ''}, vu)

if partie(2):
    print('[Placement : controle dans 3 jours, demain, aujourd\'hui, examen]')
    with Page() as pg:
        b = pg.b
        pg.ouvre('Anglais', '2027-01-07')
        r.check('dans 3 jours : aujourd\'hui, demain (rattrapage), la veille',
                [x[:3] for x in pg.lignes()] == [
                    ['Lun. 4 janvier', '17:30 – 18:15', '3 jours avant'],
                    ['Mar. 5 janvier', '16:35 – 17:20', '2 jours avant'],
                    ['Mer. 6 janvier', '14:00 – 14:30', 'la veille']], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-05')
        b.wait(0.1)
        r.check('demain : une seule revision, ce soir', pg.lignes() == [
            ['Lun. 4 janvier', '17:30 – 18:15', 'la veille',
             'Refaire le cours de mémoire']], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-04')
        b.wait(0.1)
        r.check('aujourd\'hui : il est trop tard pour reviser avant',
                'aujourd\'hui' in pg.lignes()[0][0], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-11')
        b.wait(0.1)
        r.check('jour sans cours : dimanche a 10:00', [
            'Dim. 10 janvier', '10:00 – 10:30', 'la veille', 'Relire tes erreurs']
            in pg.lignes(), pg.lignes())
        click(b, 'dialog[open] [name="kind"][value="exam"]')
        fill(b, 'dialog[open] [name="date"]', '2027-02-05')
        b.wait(0.1)
        l = pg.lignes()
        r.check('examen : 5 revisions d\'une heure, des 3 semaines avant', [
            x[2] for x in l] == ['21 jours avant', '14 jours avant', '7 jours avant',
                                 '3 jours avant', 'la veille'] and
            l[0][:2] == ['Ven. 15 janvier', '15:05 – 16:05'], l)
        r.check('... avec un sujet en entier avant de relire ses erreurs', [
            x[3] for x in l] == ['Refaire le cours de mémoire'] * 2 + [
                'Exercices, cours fermé', 'Un sujet en temps réel', 'Relire tes erreurs'], l)
        b.ev("(function(){var f=document.querySelector('dialog[open] form');"
             "[21,14].forEach(function(n){f.querySelector('[name=off][value=\"'+n+"
             "'\"]').click();});f.querySelector('[name=dur][value=\"30\"]').click();"
             "return true;})()")
        b.wait(0.1)
        l = pg.lignes()
        r.check('jours et duree au choix', len(l) == 3 and
                l[0][:3] == ['Ven. 29 janvier', '15:05 – 15:35', '7 jours avant'], l)
        click(b, 'dialog[open] [name="kind"][value="test"]')
        b.wait(0.1)
        r.check('... et gardes si on change de type', len(pg.lignes()) == 3 and
                pg.lignes()[0][1] == '15:05 – 15:35', pg.lignes())
        click(b, 'dialog[open] [data-x="cancel"]')
        b.wait(0.2)
        r.check('Annuler : rien n\'est garde', not plan(b).get('exams'))

        print('[Partiel, oral, chapitres, nombre de seances]')
        pg.ouvre('Droit', '2027-02-05', forme='partiel')
        r.check('partiel : 6 seances', len(pg.lignes()) == 6 and
                text(b, 'dialog[open] [data-x=n]') == '6', pg.lignes())
        ch = ['Chap %d' % i for i in range(1, 7)]
        fill(b, 'dialog[open] [name="topic"]', '\n'.join(ch))
        b.wait(0.1)
        l = pg.lignes()
        r.check('6 chapitres : 8 seances, chaque chapitre appris puis exerce', len(l) == 8 and
                all(sum(c in x[3] for x in l) == 2 for c in ch) and
                [x[3].split(' · ')[0] for x in l] == ['Refaire le cours de mémoire'] * 3 +
                ['Exercices, cours fermé'] * 2 + ['Un sujet en temps réel'] * 2 +
                ['Relire tes erreurs'], l)
        click(b, 'dialog[open] [data-n="-1"]')
        b.wait(0.1)
        r.check('« − » : une de moins, sans les tasser', len(pg.lignes()) == 7 and
                len({x[0] for x in pg.lignes()}) == 7, pg.lignes())
        for _ in range(2):
            click(b, 'dialog[open] [data-n="1"]')
            b.wait(0.05)
        r.check('« + » : 9 seances, une par jour au plus', len(pg.lignes()) == 9 and
                len({x[0] for x in pg.lignes()}) == 9 and
                text(b, 'dialog[open] [data-x=n]') == '9', pg.lignes())
        b.shot('controles-9-partiel')
        pg.enregistre()
        e = plan(b)['exams'][0]
        r.check('garde : un partiel, ses chapitres, lisible par l\'ancienne version', [
            e['kind'], e['form'], e['chap'], e['topic']] == [
                'exam', 'partiel', ch, ', '.join(ch)], e)
        r.check('... « Partiel de Droit »', 'Partiel de Droit : 9 révisions placées' in
                pg.toast(), pg.toast())
        pg.ouvre('Anglais', '2027-01-20', forme='oral')
        r.check('oral : a voix haute, puis en entier, puis les passages rates', [
            x[3] for x in pg.lignes()] == ['À voix haute, sans notes'] * 2 + [
                'Répondre aux questions pièges', 'Passer l\'oral en entier',
                'Les passages qui accrochent'], pg.lignes())
        pg.enregistre()
        r.check('... « Oral d\'Anglais »', 'Oral d\'Anglais' in pg.toast(), pg.toast())

    print('[Journee pleine, et trop tard ce soir]')
    plein = {'2027-01-08': {'skip': ['s9'], 'add': [
        {'id': 'o1', 'type': 'hobby', 'title': 'Week-end en famille',
         'start': mn('07:00'), 'end': mn('23:00')}]}}
    with Page(lycee(overrides=plein)) as pg:
        pg.ouvre('Histoire-Géo', '2027-01-11')
        r.check('vendredi plein : la revision passe au jeudi, libre', [
            'Jeu. 7 janvier', '18:05 – 18:50', '4 jours avant'] in [
                x[:3] for x in pg.lignes()] and
            not any('8 janvier' in x[0] for x in pg.lignes()), pg.lignes())
    with Page(heure='22:20') as pg:
        pg.ouvre('Anglais', '2027-01-07')
        r.check('22:20 : rien ce soir, rattrapage demain', [
            x[:2] for x in pg.lignes()] == [['Mar. 5 janvier', '16:35 – 17:20'],
                                            ['Mer. 6 janvier', '14:00 – 14:45']],
            pg.lignes())

    print('[Modifier]')
    ag = {'2027-01-04': [seance('maths', 7, '17:30', '18:15', done=True,
                                title='Révision Mathématiques')],
          '2027-01-08': [seance('maths', 3, '15:05', '15:50',
                                title='Refaire le DM 4')],
          '2027-01-10': [seance('maths', 1, '10:00', '10:45',
                                title='Révision Mathématiques')]}
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-11', start=480,
                                               end=600)])) as pg:
        b = pg.b
        r.check('une revision faite sur trois', nb(text(b, P + '.pl-exc small')) == '1/3',
                text(b, P + '.pl-exc'))
        pg.modifie()
        l = pg.lignes()
        r.check('la fenetre montre les revisions en place, la faite comprise',
                [x[1] for x in l] == ['faite', '15:05 – 15:50', '10:00 – 10:45'], l)
        fill(b, 'dialog[open] [name="topic"]', 'Suites')
        pg.enregistre()
        t = {x['id']: x['title'] for v in plan(b)['agenda'].values() for x in v}
        r.check('chapitre ajoute : titres suivis, sauf celui ecrit a la main',
                nb(t['rv_maths_1']) == 'Révision Mathématiques : Suites' and
                t['rv_maths_3'] == 'Refaire le DM 4', t)
        r.check('... et rien n\'a bouge', pg.revisions() == {
            7: ('01-04', '17:30'), 3: ('01-08', '15:05'), 1: ('01-10', '10:00')})
        pg.modifie()
        fill(b, 'dialog[open] [name="topic"]', 'Suites\nLimites')
        pg.enregistre()
        t = {x['id']: x['title'] for v in plan(b)['agenda'].values() for x in v}
        r.check('deux chapitres : ils passent du titre au detail',
                t['rv_maths_1'] == 'Révision Mathématiques' and
                t['rv_maths_3'] == 'Refaire le DM 4', t)
        pg.modifie()
        fill(b, 'dialog[open] [name="date"]', '2027-01-21')
        b.wait(0.1)
        r.check('controle repousse au jeudi 21 : heure du cours suivie', b.ev(
            "document.querySelector('dialog[open] [name=start]').value") == '10:00')
        pg.enregistre()
        r.check('les revisions pas encore faites sont replacees, la faite reste',
                pg.revisions() == {7: ('01-04', '17:30'), 3: ('01-18', '17:30'),
                                   1: ('01-20', '14:00')}, pg.revisions())

        print('[Supprimer, puis Annuler]')
        pg.fiche()
        click(b, 'dialog[open] [data-x="del"]')
        b.wait(0.3)
        p = plan(b)
        r.check('le controle part avec ses revisions, sauf la faite',
                not p['exams'] and pg.revisions() == {7: ('01-04', '17:30')} and
                'supprimé, avec ses révisions' in pg.toast(), pg.toast())
        r.check('... note pour les autres appareils', all(
            x in p['deleted'] for x in ('ex_maths', 'rv_maths_3', 'rv_maths_1')),
            p['deleted'])
        pg.toast_bouton()
        p = plan(b)
        r.check('Annuler : tout revient', len(p['exams']) == 1 and
                len(pg.revisions()) == 3 and 'ex_maths' not in p['deleted'],
                pg.revisions())

    print('[Revision manquee : replacee toute seule]')
    ag = {'2027-01-02': [seance('maths', 7, '10:00', '10:45')],
          '2027-01-06': [seance('maths', 3, '14:00', '14:45')],
          '2027-01-08': [seance('maths', 1, '15:05', '15:50')]}
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-09')])) as pg:
        b = pg.b
        r.check('samedi oublie : premier moment libre, ce soir a 17:30',
                pg.revisions() == {7: ('01-04', '17:30'), 3: ('01-06', '14:00'),
                                   1: ('01-08', '15:05')}, pg.revisions())
        r.check('... sans changer la date du planning (l\'autre appareil garde la '
                'priorite)', plan(b)['updated'] == 1, plan(b)['updated'])
        ok = b.until("(document.querySelector('.jd-toast')||{innerText:''}).innerText"
                     ".indexOf('manquée')>0", 6)
        r.check('... et l\'appli le dit', ok and 'Séance manquée pour ton contrôle de '
                'mathématiques : replacée aujourd\'hui à 17:30.' in pg.toast(), pg.toast())
    ag = {'2027-01-0%d' % n: [seance('maths', 9 - n, '10:00', '10:45')] for n in (1, 2, 3)}
    ag['2027-01-05'] = [seance('maths', 2, '16:35', '17:20')]
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-06', offs=[8, 7, 6, 2])]),
              heure='15:00') as pg:
        v = sorted(pg.revisions().values())
        r.check('trois oubliees, deux jours devant : deux seances par jour au plus', len(v)
                == 4 and max(sum(x[0] == k for x in v) for k in ('01-04', '01-05')) == 2, v)

    print('[Manquee ce matin : « Replacer » dans la fiche]')
    ag = {'2027-01-04': [seance('maths', 7, '10:15', '11:00')],
          '2027-01-06': [seance('maths', 3, '14:00', '14:45')],
          '2027-01-08': [seance('maths', 1, '15:05', '15:50')]}
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-09')])) as pg:
        b = pg.b
        r.check('le jour meme, elle reste a sa place', pg.revisions()[7] ==
                ('01-04', '10:15'), pg.revisions())
        pg.fiche()
        r.check('fiche : « manquée » et « Replacer »', 'manquée' in
                text(b, 'dialog[open] .ex-list li') and
                has(b, 'dialog[open] [data-x="redo"]'), text(b, 'dialog[open] .ex-list li'))
        click(b, 'dialog[open] [data-x="redo"]')
        b.wait(0.3)
        r.check('Replacer : premier moment libre, ce soir a 17:30',
                pg.revisions()[7] == ('01-04', '17:30') and
                not has(b, 'dialog[open] [data-x="redo"]') and
                'aujourd\'hui à 17:30' in pg.toast(), pg.toast())
        pg.toast_bouton()
        r.check('Annuler : elle retourne a sa place', pg.revisions()[7] ==
                ('01-04', '10:15'), pg.revisions())

if partie(3):
    print('[Rappels envoyes au serveur]')
    ag = {'2027-01-07': [seance('maths', 7, '18:05', '18:50')],
          '2027-01-11': [seance('maths', 3, '17:30', '18:15')],
          '2027-01-13': [seance('maths', 1, '14:00', '14:45')]}
    ex = [controle(start=600, end=720, topic='Fonctions'),
          controle('Bac blanc', '2027-01-16', 'bac', kind='exam', start=480,
                   end=720, offs=[1])]
    with Page(lycee(agenda=ag, exams=ex), extra=COMPTE) as pg:
        b = pg.b
        b.wait(0.4)
        ev = rappels(pg)
        rv = [x for x in ev if '|rv_' in x['k']]
        r.check('les 3 revisions, a l\'heure, avec les jours restants et quoi faire', [
            (x['k'].split('|')[0][5:], x['t'], x['i']) for x in rv] == [
            ('01-07', 'prod', 'contrôle dans 7 jours · refaire le cours de mémoire'),
            ('01-11', 'prod', 'contrôle dans 3 jours · exercices, cours fermé'),
            ('01-13', 'prod', 'contrôle demain · relire tes erreurs')], rv)
        lun = [x for x in ev if x['k'].startswith('2027-01-11') and x['t'] == 'prod']
        r.check('un seul rappel a 17:30 ; la plage reprend a 18:15', [
            (x['n'], x['k'].rsplit('|', 1)[1]) for x in lun] == [
            ('Révision maths', '1050'), ('Révision Bac blanc', '1095')], lun)
        j14 = [x['n'] for x in ev if x['k'] == 'd|2027-01-14']
        r.check('programme du matin : le controle en premier', j14 and
                j14[0].split('\n')[0] == 'Contrôle de Mathématiques à 10:00', j14)
        j16 = [x['n'] for x in ev if x['k'] == 'd|2027-01-16']
        r.check('... et l\'examen du samedi', j16 and
                nb(j16[0].split('\n')[0]) == 'Examen : Bac blanc à 08:00', j16)
        ev = rappels(pg, cours=True)
        b.wait(0.6)
        ev = envois(b)[-1]
        ec = [(x['k'].split('|')[0][5:], nb(x['n']), x.get('i')) for x in ev
              if x['t'] == 'school' and ('ontrôle' in x['n'] or 'xamen' in x['n'])]
        r.check('cours du controle et examen hors des cours : rappel « Cours et '
                'contrôles »', ec == [('01-14', 'Contrôle de Mathématiques', 'B12'),
                                      ('01-16', 'Examen : Bac blanc', None)], ec)

        print('[Agenda du telephone (.ics) et image]')
        regle(b)
        click(b, P + '[data-act="ics"]')
        b.until("!!window.__ics", 4)
        ics = (b.ev("window.__ics") or '').replace('\r\n ', '')
        r.check('.ics : revisions et controle a l\'heure du cours', all(
            x in ics for x in ('SUMMARY:Révision maths', 'Contrôle dans 3 jours',
                               'SUMMARY:Contrôle de Mathématiques')) and
            ics.count('SUMMARY:Contrôle de Mathématiques') == 1, ics[:200])
        r.check('.ics : examen du samedi, rappel la veille', 'Bac blanc' in ics and
                '-PT1440M' in ics)
        click(b, P + '[data-act="back"]')
        b.wait(0.3)
        pg.jour('2027-01-14')
        b.ev("window.JustDoExport.day=function(o){window.__jour=o;};true")
        click(b, P + '[data-act="export"]')
        b.wait(0.2)
        it = b.ev("(window.__jour||{items:[]}).items.map(function(x){"
                  "return [x.time,x.title,x.sub];})")
        r.check('image de la journee : le controle', [
            '10:00–12:00', 'Contrôle de Mathématiques', 'Fonctions · B12'] in it, it)

    print('[A l\'heure de la revision, appli ouverte sans les rappels du serveur]')
    rem = "localStorage.setItem('justdo-plan-remind',%s);localStorage.setItem(" \
        "'__perm','granted');localStorage.setItem('__blur','1')" % J(J(
            {'on': True, 'lead': 0, 'kinds': {'prod': True}}))
    ag['2027-01-07'][0]['done'] = True
    with Page(lycee(agenda=ag, exams=ex), jour='2027-01-11', heure='17:30',
              extra=rem) as pg:
        b = pg.b
        b.until("JSON.parse(sessionStorage.getItem('__notifs')||'[]').length>0", 6)
        no = b.ev("JSON.parse(sessionStorage.getItem('__notifs')||'[]')")
        r.check('une notification : titre, heure, jours restants et quoi faire', [
            (x['title'], x['body']) for x in no] == [
            ('Révision maths', 'C\'est l\'heure · 17:30 → 18:15 · '
             'contrôle dans 3 jours · exercices, cours fermé')], no)
        now = nb(text(b, P + '.pl-now'))
        r.check('« Maintenant » : la revision, et comment s\'y prendre', all(x in now
                for x in ('Révision maths', 'J-3', 'exercices, cours fermé',
                          'Bloqué plus de 5 minutes ?')), now)
        click(b, P + '.pl-now .pl-focus')
        b.wait(0.5)
        tk = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]')")
        st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")
        r.check('Pomodoro lance dessus, lie a la revision', st.get('run') and tk and
                tk[0]['txt'] == 'Révision maths' and
                tk[0]['ref'] == '2027-01-11|rv_maths_3', tk)

if partie(4):
    print('[Mode Liste]')
    with Page(lycee(mode='list')) as pg:
        b = pg.b
        r.check('le bouton est aussi dans la liste', has(b, P + '.pl-exbar .pl-exadd'))
        pg.ouvre('Histoire', '2027-01-08', 'Guerre froide')
        r.check('revisions sans heure', [x[0] for x in pg.lignes()] == [
            'Lun. 4 janvier', 'Mar. 5 janvier', 'Jeu. 7 janvier'], pg.lignes())
        pg.suite()
        r.check('... « Mettre dans ma liste »', text(
            b, 'dialog[open] [type=submit]') == 'Mettre dans ma liste')
        pg.enregistre()
        r.check('la premiere est dans « Aujourd\'hui », avec J-4 et quoi faire', all(
            x in nb(text(b, P + '.pl-ltoday')) for x in (
                'Révision Histoire : Guerre froide', 'J-4', 'Refaire le cours de mémoire')),
            text(b, P + '.pl-ltoday'))
        b.shot('controles-6-liste')
        pg.b.ev("(function(){var t=document.querySelector('.jd-toast');"
                "if(t) t.remove();})();true")

        print('[De la liste au planning]')
        click(b, P + '[data-act="mode"][data-v="plan"]')
        b.wait(0.4)
        r.check('chaque revision trouve son heure', pg.revisions() == {
            7: ('01-04', '17:30'), 3: ('01-05', '16:35'), 1: ('01-07', '18:05')},
            pg.revisions())

    ag = {'2027-01-01': [seance('maths', 7)], '2027-01-02': [seance('geo', 3)],
          '2027-01-04': [seance('geo', 1)], '2027-01-03': [seance('svt', 1)]}
    ex = [controle(date='2027-01-08'), controle('Géo', '2027-01-05', 'geo'),
          controle('SVT', '2027-01-04', 'svt')]
    with Page(lycee(mode='list', agenda=ag, exams=ex), extra=COMPTE) as pg:
        b = pg.b
        a = plan(b)['agenda']
        ou = {x['id']: k[5:] for k, v in a.items() for x in v}
        r.check('pas faite : elle passe a aujourd\'hui tant que le controle est '
                'devant', ou['rv_maths_7'] == '01-04', ou)
        r.check('... mais jamais deux du meme controle le meme jour',
                ou['rv_geo_3'] == '01-02' and ou['rv_geo_1'] == '01-04', ou)
        r.check('... ni le jour du controle', ou['rv_svt_1'] == '01-03', ou)
        ev = rappels(pg)
        d = {x['k'][2:]: x.get('n', '') for x in ev if x['k'].startswith('d|')}
        r.check('programme du matin : revision reportee jusqu\'a la veille, pas '
                'apres', all('d|2027-01-0%d' % n in [x['k'] for x in ev]
                             for n in (5, 7)) and
                not any(k > '2027-01-08' for k in d), sorted(d))

    print('[Telephone]')
    with Page(tel=True) as pg:
        b = pg.b
        pg.ouvre('Mathématiques', '2027-01-14', 'Fonctions')
        g = b.ev("(function(){var d=document.querySelector('dialog[open]');"
                 "d.querySelector('details').open=true;d.scrollTop=9999;"
                 "var s=d.querySelector('[type=submit]').getBoundingClientRect();"
                 "var c=d.querySelector('[name=off][value=\"1\"]').parentNode"
                 ".getBoundingClientRect();var q=d.querySelector('.dlg-actions')"
                 ".getBoundingClientRect();return {large:d.scrollWidth<=d.clientWidth,"
                 "bas:s.bottom<=innerHeight,ligne:s.height<60,jours:c.bottom<=q.top+1};})()")
        b.wait(0.2)
        r.check('fenetre : tient en largeur, bouton du bas toujours visible, sur une ligne',
                g['large'] and g['bas'] and g['ligne'], g)
        r.check('... et ne cache pas les derniers reglages', g['jours'], g)
        b.shot('controles-7-telephone-fenetre')
        pg.enregistre()
        r.check('le planning ne deborde pas', b.ev(
            "document.documentElement.scrollWidth") == 390)
        pg.fiche()
        r.check('la fiche non plus', b.ev(
            "(function(){var d=document.querySelector('dialog[open]');var s=d.querySelector("
            "'[data-x=ok]').getBoundingClientRect();return d.scrollWidth<=d.clientWidth && "
            "s.right<=390 && s.bottom<=innerHeight;})()"))
        b.wait(0.2)
        b.shot('controles-8-telephone')
        click(b, 'dialog[open] [data-x="ok"]')
        b.wait(0.2)
        b.ev("setView('home');true")
        b.wait(0.4)
        r.check('l\'accueil non plus', b.ev(
            "document.documentElement.scrollWidth") == 390 and
            has(b, '#hm-cd-slot [data-cd^="ex:"]'))

    print('[En anglais]')
    with Page(lang='en') as pg:
        b = pg.b
        pg.ouvre('Maths', '2027-01-14', 'Functions')
        r.check('fenetre en anglais', [x[2:] for x in pg.lignes()] == [
            ['7 days before', 'Rewrite the lesson from memory · Functions'],
            ['3 days before', 'Exercises, notes closed · Functions'],
            ['the day before', 'Go over your mistakes']], pg.lignes())
        pg.enregistre()
        x = nb(text(b, P + '.pl-exbar'))
        lab = nb(b.ev("document.querySelector('#plan-view .pl-exc').getAttribute("
                      "'aria-label')"))
        r.check('barre en anglais', x.split('\n') == ['D-10', 'Maths', '0/3', 'Another']
                and lab.startswith('Maths test, in 10 days. Sessions 0/3'), [x, lab])
        t = [nb(x['title']) for v in plan(b)['agenda'].values() for x in v]
        r.check('revisions en anglais', t == ['Maths revision: Functions'] * 3, t)

if partie(5):
    print('[« contrôle de maths jeudi » ecrit dans la ligne d\'ajout]')
    with Page() as pg:
        b = pg.b
        ligne = P + '.pl-quick '
        fill(b, ligne + 'input[name="q"]', 'contrôle de maths jeudi')
        b.wait(0.15)
        r.check('reconnu pendant qu\'on ecrit', 'jeu. 7 janvier' in nb(text(
            b, ligne + '.pl-quick-read')).lower(), text(b, ligne + '.pl-quick-read'))
        b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
        b.wait(0.3)
        v = b.ev("(function(){var d=document.querySelector('dialog[open].pl-exdlg');"
                 "if(!d) return null;var e=d.querySelector('form').elements;return ["
                 "e.kind.value,e.subject.value,e.date.value,e.start.value];})()")
        r.check('la fenetre s\'ouvre remplie', v == ['test', 'Maths', '2027-01-07', '10:00'], v)
        click(b, 'dialog[open] [data-x="plain"]')
        b.wait(0.3)
        p = plan(b)
        r.check('« Juste le noter » : une tache toute simple', not p.get('exams') and [
            x['title'] for x in p['agenda'].get('2027-01-07', [])] == ['contrôle de maths'],
            p['agenda'])
        fill(b, ligne + 'input[name="q"]', 'réviser le contrôle de maths jeudi')
        b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
        b.wait(0.3)
        r.check('« réviser le contrôle… » reste une tache', not has(b, 'dialog[open]') and
                len(plan(b)['agenda'].get('2027-01-07', [])) == 2, plan(b)['agenda'])

    print('[La fiche « où j\'en suis »]')
    ag = {'2027-01-04': [seance('maths', 7, '17:30', '18:15')],
          '2027-01-06': [seance('maths', 3, '14:00', '14:45')],
          '2027-01-08': [seance('maths', 1, '15:05', '15:35')]}
    e1 = controle(date='2027-01-09', topic='Suites, Limites', chap=['Suites', 'Limites'])
    with Page(lycee(agenda=ag, exams=[e1])) as pg:
        b = pg.b
        pg.fiche()
        L = b.ev("Array.from(document.querySelectorAll('dialog[open] .ex-list li')).map("
                 "function(x){return x.innerText;})")
        r.check('les 3 seances, dans l\'ordre, avec leur chapitre', [
            nb(x).split('\n')[:2] for x in L] == [
                ['Refaire le cours de mémoire', 'Lun. 4 janv. · 17:30 · Suites, Limites'],
                ['Exercices, cours fermé', 'Mer. 6 janv. · 14:00 · Suites, Limites'],
                ['Relire tes erreurs', 'Ven. 8 janv. · 15:05']], L)
        r.check('seule la prochaine explique comment faire', 'Ferme le cours' in L[0] and
                'Commencer cette séance' in L[0] and len(L[1].split('\n')) == 2, L)
        click(b, 'dialog[open] [data-tick="rv_maths_7"]')
        b.wait(0.3)
        r.check('cochee : 1 sur 3, enregistre, la suivante s\'ouvre',
                '1 séance faite sur 3' in text(b, 'dialog[open] .ex-sum') and
                plan(b)['agenda']['2027-01-04'][0]['done'] is True and
                has(b, 'dialog[open] .ex-list li.is-next [data-go="rv_maths_3"]'),
                text(b, 'dialog[open]'))
        b.shot('controles-10-fiche')
        click(b, 'dialog[open] [data-go="rv_maths_3"]')
        b.wait(0.5)
        tk = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-tasks')||'[]')")
        r.check('« Commencer cette séance » : le Pomodoro part dessus', not has(
            b, 'dialog[open]') and tk and tk[0]['ref'] == '2027-01-06|rv_maths_3' and
            b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}').run"), tk)

    print('[Accueil : la seance du jour, le jour J, « Alors, ce contrôle ? »]')
    ag = {'2027-01-07': [seance('maths', 1, '18:30', '19:00')]}
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-08')]), jour='2027-01-07',
              heure='17:35', vue='home') as pg:
        c = nb(text(pg.b, '#hm-ex-slot'))
        r.check('la seance de ce soir, avec un bouton pour la lancer', c.split('\n') == [
            'J-1', 'Refaire le cours de mémoire', 'Contrôle de Mathématiques · 18:30'] and
            has(pg.b, '#hm-ex-slot [data-exgo="rv_maths_1"]'), c)
    ag = {'2027-01-13': [seance('maths', 1, '14:00', '14:30', done=True)]}
    ex = [controle(start=600, end=720)]
    with Page(lycee(agenda=ag, exams=ex), jour='2027-01-14', heure='07:30',
              vue='home') as pg:
        c = nb(text(pg.b, '#hm-ex-slot'))
        r.check('le jour J : l\'heure, et ce qui est deja fait', c ==
                'Contrôle de mathématiques : aujourd\'hui à 10:00\nTu as 1 séance derrière '
                'toi. Relis tes erreurs 10 minutes, puis range tout.', c)
    with Page(lycee(agenda=ag, exams=ex), jour='2027-01-14', heure='12:30',
              vue='home') as pg:
        b = pg.b
        c = nb(text(b, '#hm-ex-slot'))
        r.check('apres : « Alors, ce contrôle ? »', c.split('\n') == [
            'Alors, ce contrôle de mathématiques ?', 'Bien', 'Moyen', 'Raté'], c)
        b.shot('controles-11-alors')
        click(b, '#hm-ex-slot [data-exres="mid"]')
        b.wait(0.3)
        r.check('la reponse est gardee, la carte s\'en va, un conseil',
                plan(b)['exams'][0]['res'] == 'mid' and not has(b, '#hm-ex-slot .ex-card')
                and 'points perdus' in pg.toast(), [plan(b)['exams'], pg.toast()])

    print('[Une version plus ancienne de l\'appli a touche au controle]')
    e2 = controle(date='2027-01-14', topic='Suites, Limites')
    with Page(lycee(exams=[e2])) as pg:
        pg.modifie()
        r.check('les chapitres sont retrouves, un par ligne', pg.b.ev(
            "document.querySelector('dialog[open] [name=topic]').value") ==
            'Suites\nLimites')

if partie(6):
    F = 'dialog[open] '
    etat = ("(function(){var d=document.querySelector('dialog[open].xc-dlg');if(!d) return null;"
            "var v=function(s){return Array.from(d.querySelectorAll(s)).filter(function(e){"
            "return e.getClientRects().length;}).map(function(e){return e.textContent.trim();});};"
            "return {page:+v('[data-page].on').length&&+d.querySelector('[data-page].on').dataset.page,"
            "titre:d.querySelector('h3').textContent,bas:v('.dlg-actions button'),"
            "tient:d.scrollHeight<=d.clientHeight+1&&d.scrollWidth<=d.clientWidth};})()")

    def laptop(pg, h=700):
        pg.b.call('Emulation.setDeviceMetricsOverride', {'width': 1366, 'height': h, 'deviceScaleFactor': 1, 'mobile': False})
        pg.b.wait(0.2)

    print('[En deux etapes, sur un PC portable]')
    with Page() as pg:
        b = pg.b
        laptop(pg)
        click(b, P + '[data-act="exAdd"]')
        b.wait(0.3)
        e = b.ev(etat)
        r.check('etape 1 : matiere et date, sans rien a faire defiler', e == {
            'page': 1, 'titre': 'Contrôle ou examen', 'bas': ['Annuler', 'Continuer'], 'tient': True}, e)
        vis = "Array.from(document.querySelectorAll('dialog[open] [data-sub]')).filter(function(x){return !x.hidden;}).length"
        r.check('sept matieres, les autres derriere « + 2 »', b.ev(vis) == 7 and text(b, F + '.xc-plus') == '+ 2', b.ev(vis))
        click(b, F + '.xc-plus')
        r.check('... un toucher les montre', b.ev(vis) == 9 and not has(b, F + '.xc-plus'))
        pg.suite()
        r.check('sans matiere : on reste, le champ le dit', b.ev(etat)['page'] == 1 and b.ev(
            "document.activeElement.name") == 'subject', b.ev("document.activeElement.name"))
        click(b, F + '[data-sub="Mathématiques"]')
        pg.suite()
        r.check('sans date : pareil', b.ev(etat)['page'] == 1 and b.ev("document.activeElement.name") == 'date')
        click(b, F + '[data-day="2027-01-14"]')
        b.wait(0.1)
        r.check('tout est choisi, et tient encore a l\'ecran', b.ev(etat)['tient'] and nb(text(
            b, F + '.xc-when')).split() == 'Jeudi 14 janvier, dans 10 jours 10:00 – 12:00'.split(), text(b, F + '.xc-when'))
        b.ev("(function(){var f=document.querySelector('dialog[open] form');f.requestSubmit();f.requestSubmit();return true;})()")
        b.wait(0.35)
        e = b.ev(etat)
        r.check('etape 2 : le programme, deja pret ; un double clic n\'enregistre pas', e == {
            'page': 2, 'titre': 'Contrôle de Mathématiques', 'bas': ['Retour', 'Mettre au planning'], 'tient': True}
            and not plan(b).get('exams'), e)
        r.check('le programme mene au jour du controle', len(pg.lignes()) == 3 and nb(text(b, F + '.xc-jour')) ==
                'Jeu. 14 janvier\nContrôle · dans 10 jours · 10:00' and nb(text(b, F + '[data-x=total]')) == '2h en tout',
                [text(b, F + '.xc-jour'), text(b, F + '[data-x=total]')])
        r.check('les reglages fins sont replies', b.ev(
            "Array.from(document.querySelectorAll('dialog[open] details')).map(function(d){return [d.open,"
            "d.querySelector('summary').innerText.replace(/\\s+/g,' ').trim()];})") == [
                [False, 'Ce qui peut tomber facultatif'], [False, 'Durée et jours 45 min']])
        b.shot('controles-12-programme')
        click(b, F + '[data-x=retour]')
        b.wait(0.1)
        r.check('« Retour » garde ce qui est choisi', b.ev(etat)['page'] == 1 and b.ev(
            "(function(){var e=document.querySelector('dialog[open] form').elements;return [e.subject.value,e.date.value];})()")
            == ['Mathématiques', '2027-01-14'])
        click(b, F + '[data-page="2"]')
        b.wait(0.1)
        r.check('l\'onglet « Programme » y ramene', b.ev(etat)['page'] == 2)
        click(b, F + '[data-n="1"]')
        b.wait(0.1)
        r.check('une seance de plus d\'un toucher', len(pg.lignes()) == 4 and text(b, F + '[data-x=n]') == '4', pg.lignes())
        click(b, F + '[data-x=chap] summary')
        b.wait(0.3)
        fill(b, F + '[name="topic"]', 'Fonctions\nSuites')
        b.wait(0.1)
        r.check('chapitres : chaque seance sait quoi revoir', sum('Fonctions' in x[3] for x in pg.lignes()) == 2 and
                text(b, F + '[data-x=chap-v]') == 'Fonctions, Suites', pg.lignes())
        click(b, F + '[data-x=reg] summary')
        b.wait(0.3)
        r.check('un seul reglage deplie a la fois', b.ev(
            "Array.from(document.querySelectorAll('dialog[open] details')).map(function(d){return d.open;})") == [False, True])
        r.check('... et visible en entier', b.ev(
            "document.querySelector('dialog[open] [data-x=offs]').getBoundingClientRect().bottom<="
            "document.querySelector('dialog[open] .dlg-actions').getBoundingClientRect().top+1"))
        pg.suite()
        r.check('enregistre : 4 seances et 2 chapitres', len(pg.revisions()) == 4 and
                plan(b)['exams'][0]['chap'] == ['Fonctions', 'Suites'] and not has(b, 'dialog[open]'), plan(b)['exams'])

        print('[L\'heure, et modifier]')
        pg.modifie()
        e = b.ev(etat)
        r.check('modifier : deux onglets, « Enregistrer » partout', e['bas'] == ['Annuler', 'Enregistrer'] and
                e['titre'] == 'Contrôle de Mathématiques' and not has(b, F + '.xc-tabs i'), e)
        click(b, F + '[data-x=heure]')
        b.wait(0.1)
        click(b, F + '[name=timed]')
        b.wait(0.1)
        r.check('l\'heure se change, et s\'enleve', text(b, F + '[data-x=heure]') == 'Ajouter une heure')
        pg.suite()
        r.check('... enregistre des la premiere page, sans toucher aux seances', plan(b)['exams'][0]['start'] is None and
                len(pg.revisions()) == 4 and not has(b, 'dialog[open]'), plan(b)['exams'])

    print('[Un controle sans aucune seance]')
    with Page(lycee(exams=[controle(date='2027-01-14')])) as pg:
        b = pg.b
        pg.fiche()
        r.check('la fiche le dit, avec un bouton', 'Aucune séance prévue.' in text(b, 'dialog[open]') and
                text(b, F + '[data-x=prog]') == 'Prévoir des séances', text(b, 'dialog[open]'))
        click(b, F + '[data-x="edit"]')
        b.until("!!document.querySelector('dialog[open] [name=subject]')", 3)
        fill(b, F + '[name="topic"]', 'Suites')
        pg.suite()
        r.check('changer un detail n\'ajoute rien tout seul', plan(b)['exams'][0]['chap'] == ['Suites'] and not pg.revisions(),
                pg.revisions())
        pg.fiche()
        click(b, F + '[data-x=prog]')
        b.until("!!document.querySelector('dialog[open] [name=subject]')", 3)
        b.wait(0.1)
        r.check('« Prévoir des séances » : le programme est deja la', b.ev(etat)['page'] == 2 and len(pg.lignes()) == 3 and
                not pg.revisions(), pg.lignes())
        pg.suite()
        r.check('... un bouton, et elles sont au planning', pg.revisions() == {
            7: ('01-07', '18:05'), 3: ('01-11', '17:30'), 1: ('01-13', '14:00')}, pg.revisions())
        pg.fiche()
        r.check('le bouton laisse la place aux seances', not has(b, F + '[data-x=prog]') and has(b, F + '.ex-list li'))
    with Page(lycee(exams=[controle(date='2027-01-04')])) as pg:
        pg.fiche()
        r.check('le jour meme : trop tard, pas de bouton', not has(pg.b, F + '[data-x=prog]'), text(pg.b, 'dialog[open]'))

    print('[Sans emploi du temps]')
    with Page(lycee(timetable=None)) as pg:
        b = pg.b
        click(b, P + '[data-act="exAdd"]')
        b.wait(0.2)
        j = b.ev("Array.from(document.querySelectorAll('dialog[open] [data-day]')).map(function(x){return x.dataset.day.slice(5);})")
        r.check('les six prochains jours sont proposes, sans le dimanche', j == [
            '01-05', '01-06', '01-07', '01-08', '01-09', '01-11'] and not has(b, F + '[data-sub]'), j)
        fill(b, F + '[name="subject"]', 'Droit')
        click(b, F + '[data-day="2027-01-11"]')
        pg.enregistre()
        r.check('deux choix, et c\'est note', [(x['subject'], x['date']) for x in plan(b)['exams']] == [('Droit', '2027-01-11')],
                plan(b).get('exams'))

    for lang, tel in (('fr', (390, 844)), ('en', (360, 740))):
        print('[Telephone, %s]' % lang)
        with Page(tel=True, lang=lang) as pg:
            b = pg.b
            b.mobile(*tel)
            b.wait(0.2)
            click(b, P + '[data-act="exAdd"]')
            b.wait(0.5)
            r.check('etape 1 : rien ne depasse, le bouton est visible', b.ev(
                "(function(){var d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth&&"
                "d.querySelector('[type=submit]').getBoundingClientRect().bottom<=innerHeight;})()"))
            click(b, F + '[data-sub="Physique-Chimie"]')
            b.ev("document.querySelectorAll('dialog[open] [data-day]')[2].click();true")
            pg.suite()
            e = b.ev(etat)
            r.check('etape 2 : tout tient sans defiler', e['page'] == 2 and e['tient'], e)
            petits = b.ev("Array.from(document.querySelectorAll('dialog[open] button,dialog[open] summary')).filter(function(x){"
                          "var q=x.getBoundingClientRect();return q.height&&q.height<36;}).map(function(x){return x.innerText;})")
            r.check('tout se touche facilement', not petits, petits)
            if lang == 'en':
                r.check('en anglais', e['titre'] == 'Physique-Chimie test' and e['bas'] == ['Back', 'Add to schedule'] and
                        'What it covers' in text(b, F + 'form') and 'in total' in text(b, F + 'form'), e)
            b.shot('controles-13-tel-' + lang)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
