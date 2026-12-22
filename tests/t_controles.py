# @parties-4
# Controles et examens (v1.9.0) : saisie, revisions placees dans les moments
# libres, changements, « Replacer », accueil, semaine et mois, rappels, agenda,
# image, mode Liste, telephone, anglais.
# La page croit etre le lundi 4 janvier 2027 (la rentree) a 15:00, avec un
# emploi du temps de lycee et des plages de concentration proposees par
# l'appli (auto : une revision peut prendre leur place).
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, DEPART_FAIT, FETE_VUE, PUSH_ABO, SB_URL, click,
                    fill, has, horloge_le, mock_supabase, partie, plan,
                    sb_calls, text)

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

    def ouvre(self, matiere=None, date=None, chapitre=None, examen=False):
        b = self.b
        click(b, P + '[data-act="exAdd"]')
        b.wait(0.2)
        if examen:
            click(b, 'dialog[open] [name="kind"][value="exam"]')
        for nom, v in (('subject', matiere), ('date', date), ('topic', chapitre)):
            if v:
                fill(b, 'dialog[open] [name="%s"]' % nom, v)
        b.wait(0.1)

    def enregistre(self):
        self.b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
        self.b.wait(0.3)

    def toast(self):
        """Dernier message, puis le retire ; « bouton » clique dessus."""
        return text(self.b, '.pl-toast').replace('\xa0', ' ')

    def toast_bouton(self):
        click(self.b, '.pl-toast button')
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
        """La journee : [heure, fin, titre, detail] de chaque ligne."""
        return self.b.ev(
            "Array.from(document.querySelectorAll('#plan-view .pl-ev')).map("
            "function(e){var q=function(s){var x=e.querySelector(s);"
            "return x?x.textContent:'';};return [q('.pl-ev-time b'),"
            "q('.pl-ev-time span'),q('.pl-ev-title'),q('.pl-ev-sub'),"
            "q('.pl-ev-ex')];})")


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
        r.check('bloc « Contrôles et examens » et son invitation',
                'Contrôles et examens' in text(b, P + '.pl-exs') and
                'tes révisions se placent' in text(b, P + '.pl-exs'))
        r.check('accueil : aucune carte de controle', b.ev(
            "setView('home');!document.querySelector('.hm-exam')"))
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
        attendu = [['Jeu. 7 janvier', '18:05 – 18:50', '7 jours avant'],
                   ['Lun. 11 janvier', '17:30 – 18:15', '3 jours avant'],
                   ['Mer. 13 janvier', '14:00 – 14:45', 'la veille']]
        r.check('apercu : 7, 3 et 1 jours avant, apres les cours',
                pg.lignes() == attendu, pg.lignes())
        fill(b, 'dialog[open] [name="topic"]', 'Fonctions')
        b.shot('controles-1-fenetre')
        r.check('rien n\'est enregistre avant « Enregistrer »',
                not plan(b).get('exams') and not plan(b)['agenda'])
        pg.enregistre()

        print('[Enregistre]')
        ex = plan(b)['exams']
        r.check('le controle est garde', len(ex) == 1 and [ex[0][k] for k in (
            'kind', 'subject', 'topic', 'date', 'start', 'end', 'offs', 'dur')] ==
            ['test', 'Mathématiques', 'Fonctions', '2027-01-14', 600, 720,
             [7, 3, 1], 45], ex)
        r.check('les 3 revisions sont celles de l\'apercu', pg.revisions() == {
            7: ('01-07', '18:05'), 3: ('01-11', '17:30'), 1: ('01-13', '14:00')},
            pg.revisions())
        r.check('message', 'Contrôle de Mathématiques : 3 révisions placées' in
                pg.toast(), pg.toast())
        bloc = nb(text(b, P + '.pl-exs'))
        r.check('compte a rebours et prochaine revision', all(x in bloc for x in (
            'J-10', 'Mathématiques', 'Fonctions', 'jeu. 14 janvier à 10:00',
            'Révisions 0/3', 'prochaine : jeu. 7 janvier à 18:05')), bloc)
        pg.toast_bouton()
        fr = pg.frise()
        r.check('« Voir » : le jour de la premiere revision, dans la frise',
                ['18:05', '18:50', 'Révision Mathématiques\xa0: Fonctions',
                 'Contrôle dans 7 jours · 45 min', ''] in fr, fr)
        r.check('... a la place de la plage de concentration', not any(
            x[2] == FOCUS for x in fr))
        r.check('... et dans « À faire ce jour », avec J-7',
                'J-7' in text(b, P + '.pl-todo .pl-task-x'))
        b.shot('controles-2-jour')
        pg.jour('2027-01-11')
        fr = pg.frise()
        r.check('plage plus longue : elle garde le reste (18:15 – 19:00)',
                ['18:15', '19:00', FOCUS] in [x[:3] for x in fr], fr)
        pg.jour('2027-01-14')
        fr = pg.frise()
        r.check('jour J : le cours annonce le controle', [
            x[4] for x in fr if x[2] == 'Mathématiques'] == ['Contrôle · Fonctions'], fr)
        r.check('jour J : bloc en haut de la journee', 'Fonctions' in
                text(b, P + '.pl-exs'))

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
        r.check('mois : « À venir » : 3 revisions puis le controle', [
            nb(x) for x in b.ev("Array.from(document.querySelectorAll("
                                "'#plan-view .pl-uptask .pl-task-t')).map("
                                "function(x){return x.textContent;})")] == [
            'Révision Mathématiques : Fonctions'] * 3 + [
            'Contrôle de Mathématiques · Fonctions'])
        b.shot('controles-4-mois')
        b.ev("setView('home');true")
        b.wait(0.5)
        h = nb(text(b, '.hm-exam'))
        r.check('accueil : « J-10 · Contrôle de Mathématiques »', all(x in h for x in (
            'J-10', 'Contrôle de Mathématiques', 'Jeu. 14 janvier à 10:00',
            'Révisions 0/3')), h)
        b.shot('controles-5-accueil')
        click(b, '.hm-exam')
        b.wait(0.7)
        r.check('... la carte ouvre le planning', b.ev(
            "!document.getElementById('plan-view').classList.contains('hidden')"))

        print('[Matiere ecrite a la main]')
        click(b, P + '[data-act="view"][data-v="day"]')
        b.wait(0.3)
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
            j = b.ev("(document.querySelector('dialog[open] [data-day]')||"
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
                [x[:2] for x in pg.lignes()] == [
                    ['Lun. 4 janvier', '17:30 – 18:15'],
                    ['Mar. 5 janvier', '16:35 – 17:20'],
                    ['Mer. 6 janvier', '14:00 – 14:45']], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-05')
        b.wait(0.1)
        r.check('demain : une seule revision, ce soir', pg.lignes() == [
            ['Lun. 4 janvier', '17:30 – 18:15', 'la veille']], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-04')
        b.wait(0.1)
        r.check('aujourd\'hui : il est trop tard pour reviser avant',
                'aujourd\'hui' in pg.lignes()[0][0], pg.lignes())
        fill(b, 'dialog[open] [name="date"]', '2027-01-11')
        b.wait(0.1)
        r.check('jour sans cours : dimanche a 10:00', [
            'Dim. 10 janvier', '10:00 – 10:45', 'la veille'] in pg.lignes(), pg.lignes())
        click(b, 'dialog[open] [name="kind"][value="exam"]')
        fill(b, 'dialog[open] [name="date"]', '2027-02-05')
        b.wait(0.1)
        l = pg.lignes()
        r.check('examen : 5 revisions d\'une heure, des 3 semaines avant', [
            x[2] for x in l] == ['21 jours avant', '14 jours avant', '7 jours avant',
                                 '3 jours avant', 'la veille'] and
            l[0][:2] == ['Ven. 15 janvier', '15:05 – 16:05'], l)
        b.ev("(function(){var f=document.querySelector('dialog[open] form');"
             "[21,14].forEach(function(n){f.querySelector('[name=off][value=\"'+n+"
             "'\"]').click();});f.querySelector('[name=dur][value=\"30\"]').click();"
             "return true;})()")
        b.wait(0.1)
        l = pg.lignes()
        r.check('jours et duree au choix', len(l) == 3 and
                l[0] == ['Ven. 29 janvier', '15:05 – 15:35', '7 jours avant'], l)
        click(b, 'dialog[open] [name="kind"][value="test"]')
        b.wait(0.1)
        r.check('... et gardes si on change de type', len(pg.lignes()) == 3 and
                pg.lignes()[0][1] == '15:05 – 15:35', pg.lignes())
        click(b, 'dialog[open] [data-x="cancel"]')
        b.wait(0.2)
        r.check('Annuler : rien n\'est garde', not plan(b).get('exams'))

    print('[Journee pleine, et trop tard ce soir]')
    plein = {'2027-01-08': {'skip': ['s9'], 'add': [
        {'id': 'o1', 'type': 'hobby', 'title': 'Week-end en famille',
         'start': mn('07:00'), 'end': mn('23:00')}]}}
    with Page(lycee(overrides=plein)) as pg:
        pg.ouvre('Histoire-Géo', '2027-01-11')
        r.check('vendredi plein : la revision passe au jeudi, libre', [
            'Jeu. 7 janvier', '18:05 – 18:50', '4 jours avant'] in pg.lignes() and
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
        r.check('une revision faite sur trois', 'Révisions 1/3' in
                text(b, P + '.pl-ex-rv'), text(b, P + '.pl-ex-rv'))
        click(b, P + '.pl-ex-main')
        b.wait(0.25)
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
        click(b, P + '.pl-ex-main')
        b.wait(0.25)
        fill(b, 'dialog[open] [name="date"]', '2027-01-21')
        b.wait(0.1)
        r.check('controle repousse au jeudi 21 : heure du cours suivie', b.ev(
            "document.querySelector('dialog[open] [name=start]').value") == '10:00')
        pg.enregistre()
        r.check('les revisions pas encore faites sont replacees, la faite reste',
                pg.revisions() == {7: ('01-04', '17:30'), 3: ('01-18', '17:30'),
                                   1: ('01-20', '14:00')}, pg.revisions())

        print('[Supprimer, puis Annuler]')
        click(b, P + '.pl-ex-main')
        b.wait(0.25)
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

    print('[Revision manquee]')
    ag = {'2027-01-02': [seance('maths', 7, '10:00', '10:45')],
          '2027-01-06': [seance('maths', 3, '14:00', '14:45')],
          '2027-01-08': [seance('maths', 1, '15:05', '15:50')]}
    with Page(lycee(agenda=ag, exams=[controle(date='2027-01-09')])) as pg:
        b = pg.b
        r.check('« 1 manquée » et bouton « Replacer »', '1 manquée' in
                nb(text(b, P + '.pl-ex-rv')) and has(b, P + '.pl-ex-redo'),
                text(b, P + '.pl-ex-rv'))
        click(b, P + '.pl-ex-redo')
        b.wait(0.3)
        r.check('Replacer : premier moment libre, ce soir a 17:30',
                pg.revisions()[7] == ('01-04', '17:30') and
                not has(b, P + '.pl-ex-redo') and
                'aujourd\'hui à 17:30' in pg.toast(), pg.toast())
        pg.toast_bouton()
        r.check('Annuler : elle retourne a sa place', pg.revisions()[7] ==
                ('01-02', '10:00') and has(b, P + '.pl-ex-redo'))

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
        r.check('les 3 revisions, a l\'heure, avec « contrôle dans 3 jours »', [
            (x['k'].split('|')[0][5:], x['t'], x['i']) for x in rv] == [
            ('01-07', 'prod', 'contrôle dans 7 jours'),
            ('01-11', 'prod', 'contrôle dans 3 jours'),
            ('01-13', 'prod', 'contrôle demain')], rv)
        lun = [x for x in ev if x['k'].startswith('2027-01-11') and x['t'] == 'prod']
        r.check('un seul rappel a 17:30 ; la plage reprend a 18:15', [
            (x['n'], x['k'].rsplit('|', 1)[1]) for x in lun] == [
            ('Révision maths', '1050'), (FOCUS, '1095')], lun)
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
        click(b, P + '[data-act="ics"]')
        b.until("!!window.__ics", 4)
        ics = (b.ev("window.__ics") or '').replace('\r\n ', '')
        r.check('.ics : revisions et controle a l\'heure du cours', all(
            x in ics for x in ('SUMMARY:Révision maths', 'Contrôle dans 3 jours',
                               'SUMMARY:Contrôle de Mathématiques')) and
            ics.count('SUMMARY:Contrôle de Mathématiques') == 1, ics[:200])
        r.check('.ics : examen du samedi, rappel la veille', 'Bac blanc' in ics and
                '-PT1440M' in ics)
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
    with Page(lycee(agenda=ag, exams=ex), jour='2027-01-11', heure='17:30',
              extra=rem) as pg:
        b = pg.b
        b.until("JSON.parse(sessionStorage.getItem('__notifs')||'[]').length>0", 6)
        no = b.ev("JSON.parse(sessionStorage.getItem('__notifs')||'[]')")
        r.check('une notification : titre, heure et « contrôle dans 3 jours »', [
            (x['title'], x['body']) for x in no] == [
            ('Révision maths', 'C\'est l\'heure · 17:30 → 18:15 · '
             'contrôle dans 3 jours')], no)
        r.check('« En ce moment » : la revision', 'Révision maths' in
                text(b, P + '.pl-nowgrp'), text(b, P + '.pl-nowgrp'))
        click(b, P + '.pl-nowpomo')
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
        r.check('le bloc est aussi dans la liste', has(b, P + '.pl-exs'))
        pg.ouvre('Histoire', '2027-01-08', 'Guerre froide')
        r.check('revisions sans heure', [x[0] for x in pg.lignes()] == [
            'Lun. 4 janvier', 'Mar. 5 janvier', 'Jeu. 7 janvier'], pg.lignes())
        pg.enregistre()
        r.check('la premiere est dans « Aujourd\'hui », avec J-4', all(
            x in nb(text(b, P + '.pl-ltoday')) for x in (
                'Révision Histoire : Guerre froide', 'J-4')),
            text(b, P + '.pl-ltoday'))
        b.shot('controles-6-liste')
        pg.b.ev("(function(){var t=document.querySelector('.pl-toast');"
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
                 "var c=d.querySelector('[name=dur][value=\"90\"]').parentNode"
                 ".getBoundingClientRect();var q=d.querySelector('.dlg-actions')"
                 ".getBoundingClientRect();return {large:d.scrollWidth<=d.clientWidth,"
                 "bas:s.bottom<=innerHeight,duree:c.bottom<=q.top+1};})()")
        b.wait(0.2)
        r.check('fenetre : tient en largeur, « Enregistrer » toujours visible',
                g['large'] and g['bas'], g)
        r.check('... et ne cache pas les derniers reglages', g['duree'], g)
        b.shot('controles-7-telephone-fenetre')
        pg.enregistre()
        r.check('le planning ne deborde pas', b.ev(
            "document.documentElement.scrollWidth") == 390)
        b.ev("document.querySelector('#plan-view .pl-exs').scrollIntoView("
             "{block:'center'});true")
        b.wait(0.2)
        b.shot('controles-8-telephone')
        b.ev("setView('home');true")
        b.wait(0.4)
        r.check('l\'accueil non plus', b.ev(
            "document.documentElement.scrollWidth") == 390 and has(b, '.hm-exam'))

    print('[En anglais]')
    with Page(lang='en') as pg:
        b = pg.b
        pg.ouvre('Maths', '2027-01-14', 'Functions')
        r.check('fenetre en anglais', [x[2] for x in pg.lignes()] == [
            '7 days before', '3 days before', 'the day before'], pg.lignes())
        pg.enregistre()
        x = nb(text(b, P + '.pl-exs'))
        r.check('bloc en anglais', all(s in x for s in (
            'Tests and exams', 'D-10', 'Sessions 0/3')), x)
        t = [nb(x['title']) for v in plan(b)['agenda'].values() for x in v]
        r.check('revisions en anglais', t == ['Maths revision: Functions'] * 3, t)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
