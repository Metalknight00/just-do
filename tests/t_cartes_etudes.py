# @parties-4
# Cartes de revision et tes etudes (phase 2) : la serie (5 minutes de vraie
# revision, ou tout ce qui etait prevu en 2 minutes au moins), les paquets
# relies a un contrôle (chaque carte vue avant), la carte de l'accueil. Le
# planning, les points et les cartes de la phase 1 ne changent pas.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import json
import sys
from cdp import Report
from outils import DEPART_FAIT, FETE_VUE, J, URL, avance, fill, has, partie, sb_calls
from outils_cartes import C, FC, Page, errs, nb, note, session

r = Report()
SITE = URL.split('/index')[0].rstrip('/')

# Outils dans la page. rep : note une carte (par sa question) en ms
# millisecondes, a l'heure t. h : une heure d'un jour de janvier.
JS = """
const D = window.JustDoCartes, F = window.JustDoFSRS, S = () => window.JustDoSerie.get();
let e = await D.lire();
const par = (q) => [...e.cards.values()].find((c) => c.q === q);
const rep = (q, ms, t, g, pomo) => D.repondre(e, par(q).id, g || 3, t || Date.now(), ms, pomo);
const h = (j, hh, mm) => new Date(2027, 0, j, hh, mm || 0).getTime();
"""


def js(pg, code):
    return pg.b.ev('(async () => {%s%s})()' % (JS, code))


def cartes(n, p=''):
    return [(p + 'q%d' % i, 'a%d' % i) for i in range(n)]


def controle(code='maths', date='2027-01-14', matiere='Mathématiques', **k):
    return dict({'id': 'ex_' + code, 'kind': 'test', 'subject': matiere, 'topic': '',
                 'date': date, 'start': None, 'end': None, 'offs': [7, 3, 1], 'dur': 45,
                 'ts': 1}, **k)


def planning(*exams):
    """Un planning avec ces controles (enregistre avant l'ouverture)."""
    p = {'version': 2, 'wk': 1, 'mode': 'plan', 'updated': 1, 'agenda': {},
         'config': {'wake': '06:45', 'sleep': '23:00', 'dinner': '19:30', 'travel': 20,
                    'sportCount': 3, 'focusMax': 2, 'holiZone': 'Zone C', 'hobbies': []},
         'timetable': {'source': 'manual', 'updated': 1, 'classes': [
             {'id': 'k1', 'day': 0, 'start': 480, 'end': 600, 'subject': 'Mathématiques',
              'room': 'B12', 'color': ''}]},
         'routine': [[] for _ in range(7)], 'exams': list(exams)}
    return "localStorage.setItem('justdo-discipline-plan',%s);" % J(J(p))


# ==========================================================================
if partie(1):
    print('[Serie : 5 minutes de vraie revision]')
    # une habitude et un Pomodoro la veille : pour voir que les points ne
    # bougent pas
    HAB = ("localStorage.setItem('justdo-data',JSON.stringify({prod:{'2027-01-03':2}}));"
           "localStorage.setItem('justdo-pomo-stats',JSON.stringify({byDay:{'2027-01-03':1},"
           "minByDay:{'2027-01-03':25}}));")
    with Page(extra=HAB) as pg:
        b = pg.b
        pg.paquet('Vocabulaire', cartes(40))
        ETAT = ("(function(){var o={};Object.keys(localStorage).sort().forEach(function(k){if(/^justdo-"
                "(data|pomo|discipline|serie|rank|pts|points)/.test(k)) o[k]=localStorage.getItem(k);});"
                "return [window.rangsStats().points,JSON.stringify(o)];})()")
        avant = b.ev(ETAT)
        x = js(pg, "for (let i = 0; i < 4; i++) await rep('q' + i, 90000); return [D.jours(), "
                   "D.serie(e, Date.now()).ms, S().todayOn];")
        r.check('4 cartes de 90 secondes : 60 comptees chacune, pas encore 5 minutes',
                x == [[], 240000, False], x)
        x = js(pg, "for (let i = 0; i < 12; i++) await rep('q0', 60000, 0, 1); return [D.jours(), "
                   "D.serie(e, Date.now()).ms];")
        r.check('la meme carte montree 12 fois ne rapporte rien de plus', x == [[], 240000], x)
        x = js(pg, "await rep('q4', 59999); const a = D.jours().length; await rep('q5', 1); "
                   "return [a, D.jours(), S().todayOn, S().count];")
        r.check('a 4 min 59 non, a 5 minutes juste oui : le jour compte',
                x == [0, ['2027-01-04'], True, 2], x)
        x = js(pg, "for (let i = 6; i < 20; i++) await rep('q' + i, 60000); return [D.jours(), S().count];")
        r.check('14 minutes de plus : toujours un seul jour', x == [['2027-01-04'], 2], x)
        apres = b.ev(ETAT)
        serie = json.loads(json.loads(apres[1]).get('justdo-serie', '{}'))
        a, z = json.loads(avant[1]), json.loads(apres[1])
        a.pop('justdo-serie', None)
        z.pop('justdo-serie', None)
        r.check('aucun point gagne, habitudes, Pomodoro et planning inchanges',
                avant[0] == apres[0] > 0 and a == z, [avant[0], apres[0]])
        x = b.ev("(function(){var d=JSON.parse(localStorage.getItem('justdo-data'));d.prod['2027-01-04']=1;"
                 "localStorage.setItem('justdo-data',JSON.stringify(d));document.dispatchEvent(new CustomEvent("
                 "'justdo:entry',{detail:{}}));return window.JustDoSerie.get().count;})()")
        r.check('une habitude le meme jour : la serie ne monte pas deux fois', x == 2, x)
        # les points du lendemain ne profitent pas d'un jour fait seulement en cartes
        x = b.ev("(function(){var k='justdo-data',K='jd-cartes-jours',d=JSON.parse(localStorage.getItem(k)),"
                 "j=localStorage.getItem(K),o=[];delete d.prod['2027-01-04'];d.prod['2027-01-02']=2;delete "
                 "d.prod['2027-01-03'];localStorage.setItem(k,JSON.stringify(d));localStorage.setItem("
                 "'justdo-pomo-stats','{}');d.prod['2027-01-04']=1;localStorage.setItem(k,JSON.stringify(d));"
                 "[null,JSON.stringify({local:['2027-01-03']})].forEach(function(v){if(v) localStorage.setItem("
                 "K,v);else localStorage.removeItem(K);o.push([window.rangsStats().points,window.JustDoSerie"
                 ".get().count]);});return o;})()")
        r.check('un jour fait seulement en cartes relie la serie (3 jours), sans changer les points',
                x[0][0] == x[1][0] > 0 and x[0][1] == 1 and x[1][1] == 3, x)

    print('[Serie : tout ce qui etait prevu]')
    with Page() as pg:
        b = pg.b
        pg.paquet('A', cartes(2, 'a'))
        x = js(pg, "await rep('aq0', 60000, 0, 4); const u = D.comptes(e, Date.now()).tout.neuves; await rep("
                   "'aq1', 59999, 0, 4); return [u, D.comptes(e, Date.now()).tout, D.jours(), D.serie(e, "
                   "Date.now()).ms];")
        r.check('tout est fait en 1 min 59 : pas encore', x[0] == 1 and x[1]['rev'] + x[1]['neuves'] == 0 and
                x[2] == [] and x[3] == 119999, x)
        pg.va('home')
        pg.va('cartes')
        id_ = pg.paquet('B', cartes(3, 'b'))
        x = js(pg, "await rep('bq0', 60000, 0, 4); await rep('bq1', 60000, 0, 4); const a = D.jours().length; "
                   "await rep('bq2', 1000, 0, 4); return [a, D.jours()];")
        r.check('il reste une carte : non, meme avec 4 minutes ; la derniere faite : oui',
                x == [0, ['2027-01-04']], x)
    with Page() as pg:
        b = pg.b
        pg.paquet('A', cartes(3, 'a'))
        x = js(pg, "await rep('aq0', 60000, 0, 4); await rep('aq1', 60000, 0, 4); const l = await rep('aq2', "
                   "60000, 0, 1); return [D.jours(), D.comptes(e, Date.now()).tout];")
        r.check('une carte ratee est encore a revoir : pas fini', x[0] == [] and x[1]['rev'] == 1, x)
        x = js(pg, "const L = []; const l = await rep('aq2', 60000, 0, 4); const a = D.jours().length; "
                   "return [a, D.jours()];")
        r.check('... reussie : fini, le jour compte', x == [1, ['2027-01-04']], x)

    print('[Serie : pas deux fois avec un Pomodoro]')
    with Page() as pg:
        b = pg.b
        pg.paquet('A', cartes(3, 'a'))
        b.ev("window.JustDoPomo.toggle();true")
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        for i in range(3):
            b.key(' ', 'Space', 32)
            b.wait(0.35)
            avance(b, 60)
            b.key('4', 'Digit4', 52)
            b.wait(0.4)
        d = pg.base()
        x = js(pg, "return [D.jours(), D.serie(e, Date.now()).ms, D.comptes(e, Date.now()).tout, "
                   "window.JustDoPomo.get().run];")
        r.check('pendant un focus : 3 minutes de cartes, tout est fait, rien de compte pour les cartes',
                x[0] == [] and x[1] == 0 and x[2]['rev'] + x[2]['neuves'] == 0 and x[3] is True and
                [l['f'] & 4 for l in d['logs']] == [4, 4, 4] and all(l['ms'] >= 60000 for l in d['logs']), x)
        r.check('... et l\'ecran de fin n\'en dit rien', 'série' not in pg.t('.fc-fin'), pg.t('.fc-fin'))
        pg.ferme()
        # le Pomodoro valide lui-meme la journee, avec ses minutes a lui
        avance(b, 5 * 60)
        b.ev("window.JustDoPomo.toggle();true")
        b.wait(0.3)
        pg.va('pomo')
        b.ev("(document.querySelector('[data-p=\"skip\"],#p-skip,.p-skip')||{click:function(){}}).click();true")
        b.wait(0.4)
        x = b.ev("[JSON.parse(localStorage.getItem('justdo-pomo-stats')||'{}').minByDay,"
                 "window.JustDoSerie.get().count,%s.jours()]" % C)
        r.check('le Pomodoro a valide la journee avec ses minutes a lui, une seule fois',
                x[0]['2027-01-04'] >= 5 and x[1] == 1 and x[2] == [], x)
        # Pomodoro en pause : les cartes comptent a nouveau
        pg.va('cartes')
        pg.paquet('B', cartes(2, 'b'))
        r.check('Pomodoro arrete', b.ev("window.JustDoPomo.get().run") is False)
        pg.clic('#cartes-view [data-a="rev"]', 0.5)
        for i in range(2):
            b.key(' ', 'Space', 32)
            b.wait(0.35)
            avance(b, 60)
            b.key('4', 'Digit4', 52)
            b.wait(0.4)
        r.check('... les 2 minutes suivantes comptent', js(pg, "return D.jours();") == ['2027-01-04'] and
                'validée' in pg.t('.fc-fin'), pg.t('.fc-fin'))

    print('[Serie : annuler, minuit]')
    with Page() as pg:
        b = pg.b
        pg.paquet('A', cartes(12, 'a'))
        x = js(pg, "for (let i = 0; i < 4; i++) await rep('aq' + i, 60000); const l = await rep('aq4', 50000); "
                   "await D.annuler(e, l); const m = D.serie(e, Date.now()).ms; e = await D.lire(); await rep("
                   "'aq5', 59000); return [m, D.serie(e, Date.now()).ms, D.jours()];")
        r.check('une reponse annulee ne compte pas, meme apres avoir relu', x == [240000, 299000, []], x)
        x = js(pg, "const l = await rep('aq6', 5000); const a = D.jours(); await D.annuler(e, l); "
                   "return [a, D.jours()];")
        r.check('un jour valide le reste', x == [['2027-01-04']] * 2, x)
        # 00:30 : nouveau jour du calendrier pour la serie, meme jour pour les cartes
        avance(b, 9.5 * 3600)
        x = js(pg, "for (let i = 7; i < 10; i++) await rep('aq' + i, 60000); return [new Date().getDate(), "
                   "D.serie(e, Date.now()).ms, D.jours(), F.jour(Date.now()) === F.jour(h(4, 15))];")
        r.check('apres minuit : un nouveau jour commence pour la serie', x == [5, 180000, ['2027-01-04'], True], x)
        avance(b, 9 * 3600)
        x = js(pg, "const a = D.serie(e, Date.now()).ms, n = e.jour.n; await rep('aq10', 60000); await rep('aq11', "
                   "60000); return [new Date().getHours(), a, n, D.jours(), S().count];")
        r.check('... 3 minutes a 00:30 et 2 le matin : le mardi compte', x == [
            9, 180000, 0, ['2027-01-04', '2027-01-05'], 2], x)

# ==========================================================================
# Un eleve revise tous les jours (ou presque) jusqu'au controle. A la fin, on lit
# l'historique dans la base : chaque carte reliee doit y etre dans les 3
# derniers jours. note() : 12 % de ratees, au hasard mais toujours pareil.
SIM = """
const plus = (ms) => sessionStorage.setItem('__plus', String(+(sessionStorage.getItem('__plus') || 0) + ms));
let graine = GRAINE;
const alea = () => (graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648;
const note = () => { const x = alea(); return x < .12 ? 1 : x < .25 ? 2 : x < .85 ? 3 : 4; };
const aller = (j, hh, mm) => plus(h(j, hh, mm || 0) - Date.now());
/* tout ce qui est prevu aujourd'hui : [prevu, cartes differentes vues, nouvelles, avancees, reste] */
const journee = async (k) => {
  e = await D.lire();
  const c0 = D.comptes(e, Date.now(), k).tout, vues = new Set();
  let nv = 0, av = 0;
  for (let n = 0; n < 5000; n++) {
    const c = D.suivante(e, k || null, Date.now());
    if (!c) break;
    if (!c.st) nv++;
    else if (c.st === 2 && F.jour(c.due) > F.jour(Date.now())) av++;
    vues.add(c.id);
    await D.repondre(e, c.id, note(), Date.now(), 7000);
    plus(8000);
  }
  const c1 = D.comptes(e, Date.now(), k).tout;
  return [c0.rev + c0.neuves, vues.size, nv, av, c1.rev + c1.neuves];
};
/* n cartes deja connues, revues il y a longtemps, qui reviennent dans des mois */
const connues = async (nom, n, ex) => {
  const m = nom.toLowerCase(), id = 'd_' + m + '000000', t = Date.now(), J = 864e5;
  await D.restaurer(D.verifier({ v: 1, decks: [{ id: id, name: nom, subj: '', chap: '', ex: ex || '', cr: t, ts: t, del: 0 }],
    cards: Array.from({ length: n }, (_, i) => ({ id: 'c_' + m + String(i).padStart(6, '0'), k: id, q: nom + i, a: 'r',
      n: i, cr: t, ts: t, del: 0, st: 2, step: 0, s: 80 + i, d: 5, last: t - 40 * J, due: t + (40 + i) * J, reps: 6, laps: 0 })),
    logs: [], opts: {} }), D.espace()).then((x) => { if (x !== n) throw new Error('cartes refusees'); });
  return id;
};
const neuves = async (nom, n, ex) => {
  e = await D.lire();
  const p = await D.paquet(e, { name: nom, ex: ex || '' });
  await D.ajouter(e, p.id, Array.from({ length: n }, (_, i) => ({ q: nom + i, a: 'r' })));
  return p.id;
};
"""


def sim(pg, code, graine=7):
    return js(pg, SIM.replace('GRAINE', str(graine)) + code)


def manque(pg, paquet, jour_ex, depuis=3):
    """Cartes du paquet sans aucune reponse dans les derniers jours avant le
    controle (jour_ex : jour de janvier). Lu dans l'historique."""
    d = pg.base()
    lim = pg.b.ev('[new Date(2027,0,%d,4).getTime(),new Date(2027,0,%d,4).getTime()]' % (
        jour_ex - depuis, jour_ex))
    vues = set(l['c'] for l in d['logs'] if not l['x'] and lim[0] <= l['t'] < lim[1])
    L = [c['id'] for c in d['cards'] if c['k'] == paquet and not c['del']]
    return len([c for c in L if c not in vues]), len(L)


if partie(2):
    print('[Contrôle dans 10 jours, 60 nouvelles cartes, un autre paquet a cote]')
    with Page(extra=planning(controle())) as pg:
        x = sim(pg, """
          const a = await neuves('A', 60, 'ex_maths'), b = await neuves('B', 60, ''), L = [];
          for (let j = 4; j < 14; j++) { aller(j, 17); L.push(await journee()); }
          return [a, b, L];""")
        L = x[2]
        r.check('chaque carte reliee est vue dans les 3 derniers jours', manque(pg, x[0], 14) == (0, 60),
                manque(pg, x[0], 14))
        r.check('le nombre annonce est exactement le nombre de cartes montrees, et il ne reste rien',
                all(y[0] == y[1] and y[4] == 0 for y in L), L)
        r.check('jamais plus de 20 nouvelles par jour : le contrôle passe d\'abord, l\'autre paquet a sa part',
                all(y[2] <= 20 for y in L) and sum(y[2] for y in L) == 120, [y[2] for y in L])
        r.check('l\'autre paquet n\'est jamais avance', manque(pg, x[1], 14)[0] > 0, manque(pg, x[1], 14))

    print('[Relie au dernier moment, limite de 20 nouvelles depassee]')
    with Page(extra=planning(controle(date='2027-01-06'))) as pg:
        x = sim(pg, """
          const a = await neuves('A', 100, 'ex_maths'), b = await neuves('B', 40, ''), L = [];
          for (let j = 4; j < 6; j++) { aller(j, 17); L.push(await journee()); }
          return [a, b, L];""")
        r.check('100 cartes en 2 jours : 50 puis 50, toutes vues', [y[2] for y in x[2]] == [50, 50] and
                manque(pg, x[0], 6) == (0, 100), x[2])
        r.check('... sans nouvelle carte de l\'autre paquet ces jours-la', all(
            not c['st'] for c in pg.base()['cards'] if c['k'] == x[1]))

    print('[Un paquet su depuis longtemps]')
    with Page(extra=planning(controle(date='2027-01-12'))) as pg:
        x = sim(pg, """
          const a = await connues('A', 61, 'ex_maths'), b = await connues('B', 30, ''), L = [];
          for (let j = 4; j < 12; j++) { aller(j, 17); L.push(await journee()); }
          return [a, b, L];""", 3)
        L = x[2]
        r.check('rien avant le dernier tour, puis un tiers par jour', [y[3] for y in L] == [
            0, 0, 0, 0, 0, 21, 20, 20], L)
        r.check('toutes repassent dans les 3 derniers jours', manque(pg, x[0], 12) == (0, 61))
        r.check('le paquet sans contrôle garde ses dates', manque(pg, x[1], 12, 30) == (30, 30))
        x = sim(pg, "aller(12, 19); e = await D.lire(); const a = D.comptes(e, Date.now()).tout; aller(13, 17); "
                    "return [a, D.comptes(e, Date.now()).tout, [...e.cards.values()].filter((c) => c.st === 2 && "
                    "F.jour(c.due) > F.jour(Date.now())).length];")
        r.check('contrôle passe : les dates normales reprennent, rien n\'est avance',
                x[0]['rev'] == x[1]['rev'] == 0 or x[1]['rev'] == 91 - x[2], x)

    print('[La nuit et le matin du contrôle]')
    with Page(extra=planning(controle(date='2027-01-05', start=600, end=660))) as pg:
        x = sim(pg, """
          await connues('A', 30, 'ex_maths'); await neuves('B', 10, 'ex_maths');
          const L = [], n = async (hh) => { aller(5, hh); e = await D.lire(); const c = D.comptes(e, Date.now()).tout;
            L.push(c.rev + c.neuves); };
          await n(1);
          for (let i = 0; i < 15; i++) await D.repondre(e, D.suivante(e, null, Date.now()).id, 4, Date.now(), 5000);
          await n(8);
          const m = await journee();
          await n(11);
          return [L, m, [...e.cards.values()].filter((c) => !c.st).length];""")
        r.check('1 h du matin : tout est propose ; 8 h : le reste ; 11 h, contrôle commence : plus rien', x == [
            [40, 25, 0], [25, 25, x[1][2], x[1][3], 0], 0], x)

    print('[Des jours sautes]')
    with Page(extra=planning(controle())) as pg:
        x = sim(pg, """
          const a = await neuves('A', 70, 'ex_maths'), k = await connues('K', 45, 'ex_maths'), L = [];
          for (const j of [4, 5, 9, 11, 13]) { aller(j, 17); L.push(await journee()); }
          return [a, k, L];""", 11)
        r.check('5 jours sautes sur 10, dont l\'avant-veille : tout est vu quand meme',
                manque(pg, x[0], 14) == (0, 70) and manque(pg, x[1], 14) == (0, 45), x[2])

    print('[Aucune nouvelle carte par jour dans les reglages]')
    with Page(extra=planning(controle(date='2027-01-08'))) as pg:
        x = sim(pg, """
          const a = await neuves('A', 30, 'ex_maths'), b = await neuves('B', 30, ''), L = [];
          await D.options(e, { neuves: 0 });
          for (let j = 4; j < 8; j++) { aller(j, 17); L.push(await journee()); }
          return [a, b, L];""", 5)
        r.check('le paquet relie est vu quand meme, l\'autre attend', manque(pg, x[0], 8) == (0, 30) and
                all(not c['st'] for c in pg.base()['cards'] if c['k'] == x[1]), x[2])

    print('[Deux contrôles qui se chevauchent]')
    with Page(extra=planning(controle(date='2027-01-09'), controle('svt', '2027-01-11', 'SVT'))) as pg:
        x = sim(pg, """
          const a = await neuves('A', 50, 'ex_maths'), a2 = await connues('D', 20, 'ex_maths'),
            b = await neuves('B', 55, 'ex_svt'), L = [];
          for (let j = 4; j < 11; j++) { aller(j, 17); L.push(await journee()); }
          return [a, a2, b, L];""", 9)
        r.check('chacun est pret a temps', manque(pg, x[0], 9) == (0, 50) and manque(pg, x[1], 9) == (0, 20) and
                manque(pg, x[2], 11) == (0, 55), x[3])
        r.check('annonce = montre, tous les jours', all(y[0] == y[1] and y[4] == 0 for y in x[3]), x[3])

    print('[Paquet par paquet, dans n\'importe quel ordre]')
    with Page(extra=planning(controle(date='2027-01-10'))) as pg:
        x = sim(pg, """
          const a = await neuves('A', 40, 'ex_maths'), b = await neuves('B', 60, ''), c = await connues('C', 30,
            'ex_maths'), L = [];
          for (let j = 4; j < 10; j++) { aller(j, 17);
            for (const k of [b, a, [a, c], null]) L.push(await journee(k)); }
          return [a, b, c, L];""", 13)
        r.check('un paquet revise seul : annonce = montre', all(y[0] == y[1] and y[4] == 0 for y in x[3]),
                [y for y in x[3] if y[0] != y[1] or y[4]])
        r.check('... tout est vu avant, et jamais plus de 20 nouvelles par jour', manque(pg, x[0], 10) == (0, 40) and
                manque(pg, x[2], 10) == (0, 30) and all(sum(y[2] for y in x[3][i:i + 4]) <= 20
                                                       for i in range(0, 24, 4)), x[3])

# ==========================================================================
PLAN = "localStorage.getItem('justdo-discipline-plan')"
SANS_FETE = "localStorage.removeItem('justdo-fete');"


def coupe(b, ou):
    """Textes coupes, ou qui sortent de leur bouton ou de l'ecran, dans « ou »."""
    return b.ev("""(function(){const R=Array.from(document.querySelectorAll(%s)).pop(),o=[];
      if(!R) return ['introuvable'];
      R.querySelectorAll('*').forEach((e)=>{
        const s=getComputedStyle(e),r=e.getBoundingClientRect();
        if(!r.width||e.closest('svg')||s.visibility==='hidden') return;
        const nom=(e.className||e.tagName)+' : '+(e.innerText||'').slice(0,30);
        if(s.textOverflow!=='ellipsis'&&s.display!=='inline'&&!/^(SELECT|INPUT|TEXTAREA)$/.test(e.tagName)&&
          e.scrollWidth>e.clientWidth+1) o.push('coupe '+nom);
        if(r.right>innerWidth+1||r.left<-1) o.push('hors ecran '+nom);
      });return o;})()""" % J(ou))


if partie(3):
    print('[Relier un paquet, depuis le paquet]')
    PASSE = controle('hist', '2027-01-03', 'Histoire')
    with Page(extra=planning(PASSE, controle('svt', '2027-01-06', 'SVT'), controle())) as pg:
        b = pg.b
        plan = b.ev(PLAN)
        pg.va('home')
        r.check('aucune carte : rien de plus sur l\'accueil', has(b, '#hm-fc-slot') and
                not has(b, '#hm-fc-slot *'))
        pg.va('cartes')
        pg.clic('#cartes-view [data-a="nouveau"]')
        x = b.ev("Array.from(document.querySelector('dialog[open] [name=ex]').options).map((o)=>o.text)")
        r.check('le paquet propose les contrôles a venir, le plus proche d\'abord', [nb(y) for y in x] == [
            'Aucun', 'Contrôle de SVT, dans 2 jours', 'Contrôle de Mathématiques, dans 10 jours'], x)
        fill(b, 'dialog[open] [name=name]', 'Cellule')
        b.ev("document.querySelector('dialog[open] [name=ex]').value='ex_svt';true")
        pg.valide(0.6)
        r.check('le lien est garde dans le paquet', [d['ex'] for d in pg.base()['decks']] == ['ex_svt'])
        js(pg, "await D.ajouter(e, [...e.decks.keys()][0], Array.from({length: 24}, (_, i) => ({q: 'c' + i, a: 'r'})));")
        pg.recharge()
        pg.va('cartes')
        r.check('la liste des paquets dit J-2', 'J-2' in pg.t('.fc-deck'), pg.t('.fc-deck'))
        pg.clic('.fc-deck')
        r.check('le paquet dit pour quand, et ou on en est',
                'Contrôle de SVT dans 2 jours · dernier tour : 0 sur 24' in pg.t('.fc-ctl'), pg.t('.fc-ctl'))
        pg.clic('dialog[open] [data-a="edit"]')
        r.check('le contrôle choisi est deja selectionne',
                b.ev("document.querySelector('dialog.fc-form [name=ex]').value") == 'ex_svt')
        pg.ferme()

        print('[Relier, depuis la fiche du contrôle]')
        CARTES_ = "return [...e.cards.values()].filter((c) => /^[DS]/.test(c.q)).map((c) => JSON.stringify(c)).sort();"
        js(pg, "for (const [n, s] of [['Dérivées', 'maths'], ['Suites', 'Mathématiques'], ['Verbes', 'Anglais']]) { "
               "const p = await D.paquet(e, {name: n, subj: s}); await D.ajouter(e, p.id, [{q: n + '1', a: 'x'}, "
               "{q: n + '2', a: 'x'}]); }")
        pg.recharge()
        pg.va('home')
        dates = js(pg, CARTES_)
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        r.check('la fiche propose de relier des cartes', 'Relier des cartes' in pg.t('.fcx'), pg.t('.fcx'))
        pg.clic('[data-fcx-a="lier"]')
        COCHES = ("Array.from(document.querySelectorAll('dialog.fc-form [name=k]')).map((i)=>[i.closest('label')"
                  ".querySelector('b').textContent,i.checked])")
        x = b.ev(COCHES)
        r.check('les paquets de la meme matiere sont deja coches, en tete de liste', x == [
            ['Dérivées', True], ['Suites', True], ['Cellule', False], ['Verbes', False]], x)
        r.check('un paquet deja relie a un autre contrôle est signale',
                'déjà pour : Contrôle de SVT' in pg.t('dialog.fc-form'), pg.t('dialog.fc-form'))
        b.ev("document.querySelectorAll('dialog.fc-form [name=k]')[1].click();true")
        pg.valide(0.5)
        LIENS = "return Object.fromEntries([...e.decks.values()].map((p) => [p.name, p.ex]));"
        x = js(pg, LIENS)
        r.check('seuls les paquets coches sont relies', x == {'Cellule': 'ex_svt', 'Dérivées': 'ex_maths',
                                                              'Suites': '', 'Verbes': ''}, x)
        r.check('la fiche, toujours ouverte, montre ou on en est', 'Dérivées · 0 vue sur 2' in pg.t('.fcx') and
                'Réviser' in pg.t('.fcx'), pg.t('.fcx'))
        # nouveau paquet depuis cette fenetre : les cases cochees sont gardees
        pg.clic('[data-fcx-a="lier"]')
        x = b.ev(COCHES)
        r.check('... et la fenetre se rouvre avec ce choix, sans rien recocher',
                [y for y in x if y[1]] == [['Dérivées', True]], x)
        b.ev("document.querySelectorAll('dialog.fc-form [name=k]')[1].click();true")
        pg.clic('dialog.fc-form [data-nv]', 0.5)
        x = b.ev("(function(f){return [f.name.value,f.subj.value,f.ex.value];})(document.querySelector("
                 "'dialog.fc-form form').elements)")
        r.check('nouveau paquet : matiere et contrôle deja remplis', x == ['', 'Mathématiques', 'ex_maths'], x)
        fill(b, 'dialog.fc-form [name=name]', 'Vecteurs')
        pg.valide(0.7)
        x = js(pg, LIENS)
        r.check('le nouveau paquet s\'ajoute a ceux qui etaient coches', x == {
            'Cellule': 'ex_svt', 'Dérivées': 'ex_maths', 'Suites': 'ex_maths', 'Verbes': '',
            'Vecteurs': 'ex_maths'}, x)
        r.check('... et s\'ouvre pour y mettre des cartes', b.ev(
            "Array.from(document.querySelectorAll('dialog[open] h3')).pop().textContent") == 'Vecteurs')
        pg.ferme()
        r.check('ton planning n\'a pas change d\'un caractere', b.ev(PLAN) == plan, len(plan))
        r.check('... ni aucune carte : relier ne change pas les dates de revision', len(dates) == 4 and
                js(pg, CARTES_) == dates, len(dates))

        print('[Reviser depuis la fiche]')
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        r.check('le bouton dit combien', 'Réviser 4 cartes' in pg.t('.fcx'), pg.t('.fcx'))
        pg.clic('[data-fcx-a="rev"]', 0.5)
        r.check('la fiche se ferme, la revision s\'ouvre', b.ev("document.querySelectorAll('dialog[open]').length") == 1
                and has(b, '.fc-rev[open]'))
        vues = []
        for i in range(4):
            vues.append(pg.t('.fc-face > small').split(' · ')[0])
            note(pg, 4)
        r.check('seulement les cartes de ce contrôle', sorted(vues) == ['Dérivées'] * 2 + ['Suites'] * 2 and
                has(b, '.fc-fin'), vues)
        n = js(pg, "const c = D.comptes(e, Date.now()).tout; return c.rev + c.neuves;")
        r.check('la fin dit ce qu\'il reste ailleurs, pas « La suite demain »', n > 1 and
                'Il reste %d cartes dans tes autres paquets' % n in pg.t('.fc-fin') and
                'La suite' not in pg.t('.fc-fin') and 'pour aujourd' not in pg.t('.fc-fin h3'), pg.t('.fc-fin'))
        pg.ferme()
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        r.check('la fiche dit que c\'est fait', '4 vues sur 4' in pg.t('.fcx') and
                'Tout est vu pour aujourd\'hui' in pg.t('.fcx') and not has(b, '[data-fcx-a="rev"]'), pg.t('.fcx'))
        pg.ferme()
        r.check('reviser ne change pas le planning non plus', b.ev(PLAN) == plan)

        print('[Contrôle passe, supprime, deplace]')
        b.ev("window.JustDoExam.open('ex_hist');true")
        b.wait(0.4)
        r.check('contrôle passe : rien a relier', has(b, 'dialog[open]') and not has(b, '.fcx *'))
        pg.ferme()
        A_FAIRE = "return D.comptes(e, Date.now()).tout;"
        avant = js(pg, A_FAIRE)
        b.ev("window.JustDoExam.open('ex_svt');true")
        b.wait(0.4)
        pg.clic('dialog[open] [data-x="del"]', 0.5)
        pg.va('cartes')
        r.check('contrôle supprime : le lien est ignore, sans erreur', 'J-2' not in pg.t('#cartes-view') and
                js(pg, LIENS)['Cellule'] == 'ex_svt', pg.t('.fc-deck'))
        pg.clic('.jd-toast button', 0.6)
        pg.va('cartes')
        r.check('suppression annulee : le lien est de nouveau la', 'J-2' in pg.t('#cartes-view') and
                js(pg, A_FAIRE) == avant, [pg.t('#cartes-view'), avant])
        x = js(pg, "const v = {}; for (const d of ['2027-01-05', '2027-01-08', '2027-01-30']) { const p = JSON.parse("
                   + PLAN + "); p.exams.find((x) => x.id === 'ex_svt').date = d; const o = window.JustDoExam.soon; "
                   "window.JustDoExam.soon = () => o().map((x) => (x.id === 'ex_svt' ? Object.assign(x, {date: d}) : x)); "
                   "v[d] = window.JustDoEtudes && D.comptes(e, Date.now(), [...e.decks.values()].find((p) => p.name === "
                   "'Cellule').id).tout.neuves; window.JustDoExam.soon = o; } return v;")
        r.check('contrôle avance ou repousse : le nombre du jour suit tout de suite',
                x['2027-01-05'] == 24 and x['2027-01-08'] < 24, x)

    print('[Accueil et fete de la serie]')
    with Page(vue='home', extra=SANS_FETE) as pg:
        b = pg.b
        js(pg, "const p = await D.paquet(e, {name: 'Verbes'}); await D.ajouter(e, p.id, [1, 2, 3].map((i) => ({q: 'v' + i, "
               "a: 'x'})));")
        pg.recharge()
        r.check('la carte est la des que l\'accueil s\'affiche', '3 cartes à réviser' in pg.t('#hm-fc-slot') and
                '3 nouvelles' in pg.t('#hm-fc-slot'), pg.t('#hm-fc-slot'))
        pg.clic('#hm-fc-slot .ex-hit', 0.8)
        r.check('la toucher ouvre Cartes', b.ev("!document.querySelector('#cartes-view').classList.contains('hidden')"))
        pg.va('home')
        pg.clic('#hm-fc-slot .ex-play', 0.5)
        r.check('le bouton lance la revision', has(b, '.fc-rev[open]'))
        for i in range(3):
            b.key(' ', 'Space', 32)
            b.wait(0.35)
            avance(b, 50)
            b.key('4', 'Digit4', 52)
            b.wait(0.4)
        b.wait(0.8)
        r.check('tout est revise : la fin dit quand est la suite', 'pour aujourd' in pg.t('.fc-fin h3') and
                'La suite dans' in pg.t('.fc-fin'), pg.t('.fc-fin'))
        r.check('le jour est valide ; pas de fete derriere la fenetre', 'Ta série est validée' in pg.t('.fc-fin') and
                not has(b, '#fete-ov'), pg.t('.fc-fin'))
        pg.clic('.fc-notes [data-close]', 0)
        r.check('fenetre fermee : la serie est fetee', b.until("!!document.querySelector('#fete-ov.show')", 4))
        b.key('Escape', 'Escape', 27)
        b.wait(0.6)
        r.check('tout est fait : la carte de l\'accueil disparait', not has(b, '#hm-fc-slot *'), pg.t('#hm-fc-slot'))
        r.check('la serie du haut est a jour', '1' in pg.t('#streak') if has(b, '#streak') else
                b.ev('window.JustDoSerie.get().count') == 1)
        x = b.ev("(function(){localStorage.setItem('justdo-data',JSON.stringify({prod:{'2027-01-04':1}}));document"
                 ".dispatchEvent(new CustomEvent('justdo:entry',{detail:{}}));return 1;})()")
        b.wait(1)
        r.check('une habitude ensuite : pas de deuxieme fete', not has(b, '#fete-ov'))
    with Page(vue='home', extra=planning(controle(date='2027-01-05'))) as pg:
        b = pg.b
        js(pg, "const p = await D.paquet(e, {name: 'Dérivées', ex: 'ex_maths'}); await D.ajouter(e, p.id, [{q: 'v', "
               "a: 'x'}]);")
        pg.recharge()
        r.check('accueil : une carte, et pour quel contrôle', '1 carte à réviser' in pg.t('#hm-fc-slot') and
                'Contrôle de Mathématiques demain' in pg.t('#hm-fc-slot'), pg.t('#hm-fc-slot'))
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        # le contrôle commence a 18:00 : apres, il ne compte plus
        pg.ferme()
        avance(b, 27 * 3600 - 60)
        x = [pg.b.ev("window.JustDoExam.soon()[0].over")]
        avance(b, 120)
        x.append(pg.b.ev("window.JustDoExam.soon()[0].over"))
        r.check('le jour meme : relie jusqu\'a l\'heure du contrôle, plus apres', x == [False, True] and
                js(pg, "return window.JustDoEtudes.paquets(e).size;") == 0, x)

    for lang in ('fr', 'en'):
        print('[Telephone, %s]' % lang)
        for w, h in ((390, 844), (320, 640)):
            with Page(lang=lang, tel=(w, h), vue='home', extra=planning(
                    controle('svt', '2027-01-06', 'SVT'), controle(chap=['Dérivées', 'Suites']))) as pg:
                b = pg.b
                js(pg, "const p = await D.paquet(e, {name: 'Un nom de paquet vraiment très long, pour voir', subj: 'SVT', "
                       "ex: 'ex_svt'}); await D.ajouter(e, p.id, Array.from({length: 120}, (_, i) => ({q: 'v' + i, a: 'x'})));"
                       "for (let i = 0; i < 25; i++) await D.paquet(e, {name: 'Paquet ' + i, subj: i % 9 ? '' : "
                       "'Mathématiques'});")
                pg.recharge()
                ko = {}

                def voir(nom, ou):
                    x = coupe(b, ou)
                    if x:
                        ko[nom] = x[:4]
                voir('accueil', '#hm-fc-slot')
                pg.va('cartes')
                voir('paquets', '#cartes-view')
                b.ev("Array.from(document.querySelectorAll('.fc-deck')).find((x)=>/vraiment/.test(x.innerText))"
                     ".click();true")
                b.wait(0.4)
                voir('paquet', 'dialog[open]')
                pg.clic('dialog[open] [data-a="edit"]', 0.4)
                voir('modifier', 'dialog[open]')
                pg.ferme()
                b.ev("window.JustDoExam.open('ex_svt');true")
                b.wait(0.4)
                voir('fiche', 'dialog[open]')
                pg.clic('[data-fcx-a="lier"]', 0.4)
                voir('choix', 'dialog[open]')
                y = b.ev("(function(){var d=Array.from(document.querySelectorAll('dialog[open]')).pop(),x=d"
                         ".querySelector('.primary').getBoundingClientRect(),r=d.getBoundingClientRect();return ["
                         "r.top>=-1&&r.bottom<=innerHeight+1,x.bottom<=innerHeight,d.querySelectorAll('label').length];})()")
                if y[:2] != [True, True] or y[2] != 26:
                    ko['26 paquets : Enregistrer hors de l\'ecran'] = y
                b.shot('etudes-tel-choix-%d-%s' % (w, lang))
                y = b.ev("(function(){var L=document.querySelector('.fcx-l'),d=L.lastElementChild;L.scrollTop=1e5;"
                         "return d.getBoundingClientRect().bottom<=L.getBoundingClientRect().bottom+1;})()")
                if not y:
                    ko['dernier paquet de la liste'] = 'jamais visible'
                pg.ferme()
                pg.clic('#cartes-view [data-a="regl"]')
                voir('reglages', 'dialog[open]')
                pg.ferme()
                r.check('%d px : aucun texte coupe, rien hors de l\'ecran' % w, not ko, ko)
                b.ev("window.JustDoExam.open('ex_svt');true")
                b.wait(0.4)
                pg.clic('[data-fcx-a="rev"]', 0.7)
                ok = has(b, '.fc-rev[open]')
                b.ev("history.back();true")
                b.wait(0.6)
                r.check('... reviser depuis la fiche, puis retour : on revient a l\'app', ok and
                        not has(b, 'dialog[open]') and b.ev("!document.querySelector('#cartes-view').classList"
                                                            ".contains('hidden')"), ok)

# ==========================================================================
if partie(4):
    print('[La serie et les comptes]')
    JOURS = "localStorage.getItem('jd-cartes-jours')"
    with Page() as pg:
        b = pg.b

        def compte(n):
            b.ev((session(n) if n else "localStorage.removeItem('justdo-auth-session');") + 'true')
            pg.recharge()
            b.wait(0.8)
            pg.va('cartes')

        def etat():
            return js(pg, "return [D.jours(), S().count, S().todayOn];")
        AUJ = ['2027-01-04']
        pg.paquet('Sans compte', cartes(5, 's'))
        js(pg, "for (let i = 0; i < 5; i++) await rep('sq' + i, 60000);")
        r.check('sans compte : 5 minutes, jour valide', etat() == [AUJ, 1, True], etat())
        compte('alice')
        r.check('Alice se connecte : ce jour n\'est pas a elle d\'office', etat() == [[], 0, False], etat())
        pg.clic('#cartes-view [data-a="adopter"]', 0.9)
        r.check('elle range les cartes dans son compte : le jour les suit', etat() == [AUJ, 1, True], etat())
        x = json.loads(b.ev(JOURS))
        r.check('... il ne reste rien sans compte, et aucun identifiant n\'est ecrit', len(x) == 1 and
                'local' not in x and 'alice' not in b.ev(JOURS), b.ev(JOURS))
        compte('bob')
        r.check('Bob n\'a pas la serie d\'Alice', etat() == [[], 0, False], etat())
        pg.paquet('Paquet Bob', cartes(2, 'b'))
        js(pg, "for (let i = 0; i < 2; i++) await rep('bq' + i, 60000, 0, 4);")
        r.check('... il valide la sienne', etat() == [AUJ, 1, True] and len(json.loads(b.ev(JOURS))) == 2, etat())
        b.ev("window.justdoOpenAccount();document.getElementById('acc-del').click();true")
        b.wait(0.3)
        fill(b, '#acc-del-in', 'SUPPRIMER')
        pg.clic('#acc-del-yes', 1.5)
        b.until("!document.getElementById('boot') && !!document.getElementById('rk-chip')", 15)
        b.wait(0.8)
        r.check('Bob supprime son compte : ses cartes et ses jours restent sur l\'appareil', etat() == [AUJ, 1, True] and
                'local' in json.loads(b.ev(JOURS)) and 'Paquet Bob' in js(pg, "return [...e.decks.values()].map("
                                                                       "(p) => p.name);"), [etat(), b.ev(JOURS)])
        compte('alice')
        r.check('Alice retrouve la sienne', etat() == [AUJ, 1, True], etat())
        # les cartes ont leur propre synchro (t_cartes_synchro.py)
        x = json.dumps([c for c in sb_calls(b) if c['path'] != FC])
        r.check('rien des cartes ni de leurs jours dans les donnees habituelles du compte', len(x) > 10 and
                'cartes-jours' not in x and 'Sans compte' not in x and 'ex_' not in x, len(x))

    print('[Sauvegarde et restauration]')
    with Page(extra=planning(controle())) as pg:
        b = pg.b
        pg.paquet('Dérivées', cartes(5, 'd'))
        js(pg, "await D.relier(e, 'ex_maths', [...e.decks.keys()]); for (let i = 0; i < 5; i++) await rep('dq' + i, 60000);")
        ESP = ("window.__f='';(function(){var c=URL.createObjectURL;URL.createObjectURL=function(x){"
               "if(x&&x.type==='application/json') x.text().then(function(s){window.__f=s;});return "
               "c.call(URL,x);};HTMLAnchorElement.prototype.click=function(){};})();true")
        pg.va('settings')
        b.ev(ESP)
        pg.clic('#st-bk-exp', 0)
        b.until("!!window.__f", 8)
        f = b.ev('window.__f')
        x = json.loads(f)
        r.check('le fichier contient le lien et les jours de la serie', x['cartes']['jours'] == ['2027-01-04'] and
                x['cartes']['decks'][0]['ex'] == 'ex_maths', x['cartes']['jours'])

        def efface():
            b.goto('about:blank')
            b.call('Storage.clearDataForOrigin', {'origin': SITE, 'storageTypes': 'indexeddb,local_storage'})
            b.goto(URL)
            b.ev("localStorage.setItem('justdo-lang','fr');localStorage.setItem('justdo-seen-version','9.9.9');"
                 + DEPART_FAIT + FETE_VUE + 'true')
            pg.recharge()

        def restaure(txt):
            pg.va('settings')
            b.ev("(function(s){var i=document.getElementById('st-bk-file'),d=new DataTransfer();d.items.add("
                 "new File([s],'s.json',{type:'application/json'}));i.files=d.files;i.dispatchEvent(new "
                 "Event('change'));})(%s);true" % J(txt))
            b.until("!!document.getElementById('st-bk-ok')", 5)
            b.ev("window.__avant=1;document.getElementById('st-bk-ok').click();true")
            b.until("!window.__avant&&document.readyState==='complete'", 10)
            pg.pret()
        efface()
        r.check('tout efface', js(pg, "return [e.decks.size, D.jours()];") == [0, []])
        restaure(f)
        restaure(f)
        x = js(pg, "return [D.jours(), S().todayOn, [...e.decks.values()].map((p) => p.ex), "
                   "[...window.JustDoEtudes.paquets(e).values()].map((x) => x.jj), e.jour.n];")
        r.check('restaure (deux fois) : lien, contrôle et serie sont la, sans doublon', x == [
            ['2027-01-04'], True, ['ex_maths'], ['J-10'], 5], x)
        # fichier fait avec la phase 1 : ni lien, ni jours, ni marque Pomodoro,
        # une seule date par ligne, historique numerote au hasard
        x = json.loads(f)
        x['cartes'].pop('jours')
        for d in x['cartes']['decks']:
            d.pop('ex')
            d.pop('tx')
        for c in x['cartes']['cards']:
            c.pop('tm')
        for i, l in enumerate(x['cartes']['logs']):
            l.pop('f')
            l['id'] = 'h_auhasard%d' % i
        efface()
        restaure(json.dumps(x))
        y = js(pg, "return [D.jours(), [...e.decks.values()].map((p) => p.ex), e.cards.size, e.jour.n];")
        r.check('sauvegarde de la phase 1 : reprise sans rien perdre, rien d\'invente', y == [[], [''], 5, 5], y)
        x['cartes']['jours'] = ['2027-99-99', 5, None, 'x', '2026-12-30', '2099-01-01']
        x['cartes']['decks'][0]['ex'] = '<img src=x>'
        efface()
        restaure(json.dumps(x))
        y = js(pg, "return [S().count, S().best, [...e.decks.values()].map((p) => p.ex)];")
        r.check('jours et lien abimes dans le fichier : ignores', y == [0, 1, ['']] and b.errors == [], y)

    print('[Cartes faites avec la phase 1]')
    with Page(extra=planning(controle())) as pg:
        b = pg.b
        pg.paquet('Ancien', cartes(30, 'a'))
        js(pg, "for (let i = 0; i < 6; i++) await rep('aq' + i, 9000);")
        VIEUX = """new Promise((ok)=>{const q=indexedDB.open('justdo-cartes');q.onsuccess=()=>{const d=q.result,
          t=d.transaction(['decks','logs'],'readwrite');['decks','logs'].forEach((s)=>{const m=t.objectStore(s);m.getAll()
          .onsuccess=(e)=>e.target.result.forEach((x)=>{delete x.ex;delete x.p;m.put(x);});});t.oncomplete=()=>{d.close();
          ok(1);};};})"""
        b.ev(VIEUX)
        avant = pg.base()
        pg.recharge()
        pg.va('cartes')
        r.check('ouvertes telles quelles', '14 nouvelles' in pg.t('.fc-top') and '6 réponses' in pg.t('.fc-fait') and
                js(pg, "return D.serie(e, Date.now()).ms;") == 54000, pg.t('.fc-top'))
        pg.clic('.fc-deck')
        pg.ferme()
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        pg.ferme()
        r.check('les regarder ne change rien dans la base', pg.base() == avant)

    print('[Deux fenetres]')
    with Page(extra=planning(controle())) as pg:
        b = pg.b
        id_ = pg.paquet('Avant', cartes(3, 'a'))
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        pg.clic('[data-fcx-a="lier"]')
        b.ev("window.__f=window.open(location.href);true")
        b.until("!!(window.__f&&window.__f.JustDoAuth&&window.__f.document.readyState==='complete')", 15)
        b.ev("(async()=>{const B=window.__f.JustDoCartes,z=await B.lire();await B.paquet(z,{id:%s,name:'Après'});"
             "return 1;})()" % J(id_))
        b.wait(0.6)
        b.ev("document.querySelector('dialog.fc-form [name=k]').checked=true;true")
        pg.valide(0.6)
        x = [[d['name'], d['ex']] for d in pg.base()['decks']]
        r.check('paquet renomme ailleurs pendant le choix : le nouveau nom reste', x == [['Après', 'ex_maths']], x)
        b.ev("window.__f.close();true")

    print('[Stockage bloque]')
    with Page(vue=None, extra=planning(controle())) as pg:
        b = pg.b
        b.call('Page.addScriptToEvaluateOnNewDocument', {'source':
               "Object.defineProperty(window,'indexedDB',{get:function(){return undefined;}});"})
        pg.recharge()
        pg.va('home')
        x = [has(b, '#hm-fc-slot *'), nb(b.ev("document.getElementById('home-view').innerText")).count('Contrôle')]
        b.ev("window.JustDoExam.open('ex_maths');true")
        b.wait(0.4)
        r.check('accueil, contrôle et serie marchent sans les cartes', x[0] is False and x[1] >= 1 and
                has(b, 'dialog[open] .ex-sum') and not has(b, '.fcx *') and
                b.ev('window.JustDoSerie.get().count') == 0 and not b.ev('window.__dit.length'), x)

    print('[Vitesse, 20 000 cartes]')
    with Page(vue=None, extra=planning(controle(date='2027-01-07'), controle('svt', '2027-01-20', 'SVT'))) as pg:
        b = pg.b
        sim(pg, """for (let i = 0; i < 10; i++) await connues('G' + i, 1500, i < 2 ? 'ex_maths' : i < 4 ? 'ex_svt' : '');
          await neuves('N', 5000, 'ex_svt');""")
        pg.recharge()
        b.wait(0.5)
        b.call('Emulation.setCPUThrottlingRate', {'rate': 4})
        x = b.ev("""(async()=>{const D=window.JustDoCartes,o={},m=async(k,f)=>{const t=performance.now();const r=await f();
          o[k]=Math.round(performance.now()-t);return r;};const e=await m('lire',()=>D.lire());o.n=e.cards.size;
          await m('comptes',()=>D.comptes(e,Date.now()));await m('suivante',()=>D.suivante(e,null,Date.now()));
          await m('accueil',()=>window.JustDoEtudes.homeHtml());await m('serie',()=>window.JustDoSerie.get());return o;})()""")
        b.call('Emulation.setCPUThrottlingRate', {'rate': 1})
        r.check('processeur ralenti 4 fois : la carte suivante et l\'accueil restent rapides', x['n'] == 20000 and
                x['suivante'] < 400 and x['accueil'] < 600 and x['serie'] < 60, x)

b = type('Fin', (), {'errors': errs})()
n = r.end(b)
sys.exit(1 if n else 0)
