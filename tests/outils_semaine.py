# Une semaine inventee de lyceen, pour les tests du planning (1.14.0).
# semaine(blocs=…, **k) : le planning enregistre ; k remplace ou ajoute
# (agenda, exams, view, overrides, done…). BLOCS : des plages de concentration
# raisonnables ; LOURD : comme avant la 1.14.0 (jusqu'a trois par jour, des
# 7 h 15). Lundi = 0.
FOCUS = 'Plage de concentration'
LUNDI = '2027-01-04'


def mn(h):
    return int(h[:-3]) * 60 + int(h[-2:])


COURS = {
    0: [('08:00', '09:55', 'Maths', 'B12', '#6fa8ff'), ('10:10', '12:05', 'Français', 'A3', '#ff8f6b'),
        ('13:35', '15:30', 'NSI', 'Info 1', '#5ee0e0')],
    1: [('09:00', '10:55', 'Physique-Chimie', 'Labo 2', '#4cc3e8'), ('11:10', '12:05', 'Anglais', 'A7', '#4fd1a1'),
        ('14:00', '15:55', 'EPS', 'Gymnase', '#ff6b6b')],
    2: [('08:00', '09:55', 'Maths', 'B12', '#6fa8ff'), ('10:10', '12:05', 'Philosophie', 'C2', '#ff6b9a')],
    3: [('08:00', '08:55', 'Anglais', 'A7', '#4fd1a1'), ('08:55', '09:50', 'Histoire-Géo', 'C1', '#c58bff'),
        ('10:10', '12:05', 'NSI', 'Info 1', '#5ee0e0'), ('13:35', '15:30', 'Physique-Chimie', 'Labo 2', '#4cc3e8'),
        ('15:45', '17:40', 'Maths', 'B12', '#6fa8ff')],
    4: [('10:10', '12:05', 'Histoire-Géo', 'C1', '#c58bff'), ('13:35', '15:30', 'Philosophie', 'C2', '#ff6b9a'),
        ('15:45', '16:40', 'Vie de classe', 'B12', '#a8a8b8')],
}
BLOCS = {0: ['16:00-17:30', '17:55-19:25'], 1: ['16:25-17:55'], 2: ['14:00-15:30'], 3: ['18:00-19:00'],
         4: ['17:10-18:40'], 5: ['09:30-11:00', '14:00-15:30'], 6: ['09:30-11:00']}
LOURD = {0: ['16:00-17:30', '17:55-19:25'], 1: ['07:15-08:45', '16:25-17:55', '20:30-21:30'],
         2: ['14:00-15:30', '15:55-17:25'], 3: ['18:00-19:00', '20:30-21:30'],
         4: ['07:15-08:45', '08:50-09:50', '17:10-18:40'], 5: ['07:15-08:45', '09:10-10:40', '14:00-15:30'],
         6: ['07:15-08:45', '09:10-10:40', '14:00-15:30']}


def creneau(id_, typ, titre, de, a, **k):
    return dict({'id': id_, 'type': typ, 'title': titre, 'start': mn(de), 'end': mn(a)}, **k)


def routine(blocs=BLOCS):
    w = []
    for d in range(7):
        cours = COURS.get(d)
        midi = '12:20' if d in (0, 2, 4) else '12:15'
        L = [creneau('w%d' % d, 'sleep', 'Réveil & routine du matin', '06:30', '07:00', gen=True),
             creneau('m%d' % d, 'meal', 'Déjeuner', midi, midi[:2] + ':55', gen=True),
             creneau('d%d' % d, 'meal', 'Dîner & déconnexion', '19:30', '20:15', gen=True),
             creneau('b%d' % d, 'sleep', 'Coucher', '22:30', '23:30', gen=True)]
        if cours:
            t = mn(cours[0][0])
            L.append(dict(creneau('t%d' % d, 'travel', 'Trajet', '00:00', '00:01', gen=True),
                          start=t - 30, end=t))
        if d == 1:
            L.append(creneau('s1', 'sport', 'Sport', '18:15', '19:15', gen=True))
        for j, b in enumerate(blocs.get(d, [])):
            de, a = b.split('-')
            L.append(creneau('p%d%d' % (d, j), 'prod', FOCUS, de, a, gen=True, auto=True, items=[]))
        w.append(sorted(L, key=lambda x: x['start']))
    return w


def semaine(blocs=BLOCS, config=None, **k):
    p = {'version': 2, 'wk': 1, 'mode': 'plan', 'updated': 1, 'view': 'day', 'agenda': {},
         'overrides': {}, 'done': {}, 'exams': [],
         'config': dict({'wake': '06:30', 'sleep': '22:30', 'dinner': '19:30', 'dinnerDur': 45,
                         'travel': 30, 'sportMode': 'auto', 'sportCount': 1, 'sportDur': 60,
                         'focusMax': 2, 'focusDur': 0, 'holiZone': 'none', 'hobbies': []},
                        **(config or {})),
         'timetable': {'source': 'manual', 'updated': 1, 'classes': [
             {'id': 'c%d%d' % (d, i), 'day': d, 'start': mn(a), 'end': mn(b), 'subject': m,
              'room': s, 'color': c, 'week': None}
             for d in COURS for i, (a, b, m, s, c) in enumerate(COURS[d])]},
         'routine': routine(blocs)}
    p.update(k)
    return p


def tache(id_='tk1', titre='DM de maths', **k):
    return dict({'id': id_, 'title': titre, 'start': None, 'end': None, 'cat': 'prod',
                 'done': False, 'struck': False}, **k)


def controle(date, matiere='Philosophie', id_='ex_a1', **k):
    return dict({'id': id_, 'subject': matiere, 'kind': 'test', 'form': '', 'date': date,
                 'start': None, 'end': None, 'topic': '', 'chap': [], 'dur': 45, 'res': '',
                 'offs': []}, **k)


# A donner a focus_faits : un peu de lecture la veille. Sans rien hier, la page
# propose de repartir doucement (plan-reprise.js, teste dans t_recompenses.py).
VEILLE = {'j0103': {'Lecture': 10}}


def focus_faits(**jours):
    """Statistiques du Pomodoro : focus_faits(j0102={'Maths': 50}) = 50 min le
    2 janvier 2027."""
    d = {'h': {}, 'm': {}, 's': {}}
    for k, by in jours.items():
        j = '2027-%s-%s' % (k[1:3], k[3:5])
        d['h'][j] = len(by)
        d['m'][j] = sum(by.values())
        d['s'][j] = by
    return {'v': 2, 'base': {'sessions': 0, 'totalMinutes': 0, 'n': {}, 'm': {}, 's': {}},
            'dev': {'abcdef123456': d}, 'sessions': sum(d['h'].values()),
            'totalMinutes': sum(d['m'].values()), 'byDay': d['h'], 'minByDay': d['m'],
            'bySubj': d['s']}
