# Synchronisation du planning entre deux appareils (PC + telephone), avec
# le vrai code de compte.js et de fausses copies locales et Cloud.
import sys
from cdp import Browser, Report
from outils import J, block_supabase, start

b = Browser(1000, 800)
r = Report()


def v2(updated, agenda, done, wake='07:00'):
    return {'version': 2, 'updated': updated,
            'config': {'wake': wake, 'sleep': '23:00'},
            'timetable': None, 'routine': [[] for _ in range(7)],
            'agenda': agenda, 'overrides': {}, 'done': done, 'view': 'day'}


V1 = {'config': {'wake': '06:00', 'sleep': '22:00'},
      'schedule': [[] for _ in range(7)], 'viewMode': 'day',
      'skips': {}, 'done': {}, 'ts': 9000}


def run(local, cloud, extra_local=None, extra_cloud=None):
    snap = {}
    if cloud is not None:
        snap['justdo-discipline-plan'] = cloud
    snap.update(extra_cloud or {})
    return b.ev("""(function(local, extra, snap){
      localStorage.removeItem('justdo-discipline-plan');
      if (local !== null)
        localStorage.setItem('justdo-discipline-plan', JSON.stringify(local));
      Object.keys(extra).forEach(function(k){
        localStorage.setItem(k, JSON.stringify(extra[k])); });
      var changed = window.__merge(snap);
      return {changed: changed,
        plan: JSON.parse(localStorage.getItem('justdo-discipline-plan')||'null'),
        cfg: JSON.parse(localStorage.getItem('justdo-cfg')||'null')};
    })(%s, %s, %s)""" % (J(local), J(extra_local or {}), J(snap)))


try:
    block_supabase(b)
    start(b)
    ok = b.ev("""(async function(){
      var src = (await (await fetch('compte.js', {cache:'no-store'})).text())
        .replace(/\\r\\n/g, '\\n');
      var hook = 'window.JustDoAuth = {\\n    pushCloud: function () { schedulePush(); },';
      if (src.indexOf(hook) < 0) return 'hook not found';
      src = src.replace(hook, 'window.__merge = mergeSnapshot; return;\\n  ' + hook);
      (new Function(src))();
      return typeof window.__merge;
    })()""")
    r.check('code de synchro charge pour le test', ok == 'function', ok)

    print('[Telephone encore en v1.3.0, PC a jour]')
    loc = v2(2000, {'2026-12-12': [{'id': 'A', 'title': 'Devoir maths'}]},
             {'2026-12-12': {'u1': True}})
    out = run(loc, V1)
    r.check('ancienne copie du Cloud n\'ecrase pas le planning du PC',
            out['plan'] == loc, out['plan'] and out['plan'].get('version'))

    print('[Deux appareils a jour]')
    cl = v2(3000, {'2026-12-12': [{'id': 'B', 'title': 'Fiche histoire'}],
                   '2026-12-13': [{'id': 'C', 'title': 'Sport'}]},
            {'2026-12-12': {'u2': True}}, wake='06:30')
    out = run(loc, cl)
    p = out['plan']
    r.check('la copie la plus recente sert de base (reveil 06:30)',
            p['config']['wake'] == '06:30' and p['updated'] == 3000)
    ids = sorted(x['id'] for v in p['agenda'].values() for x in v)
    r.check('taches des deux appareils reunies', ids == ['A', 'B', 'C'], ids)
    r.check('coches des deux appareils reunies',
            p['done'].get('2026-12-12') == {'u1': True, 'u2': True},
            p['done'])
    r.check('changement detecte (rafraichit l\'affichage)', out['changed'])
    out2 = run(p, cl)
    r.check('deuxieme passage : rien ne change', not out2['changed'])

    print('[Telephone qui vient d\'etre mis a jour, avec une vieille copie]')
    out = run(V1, cl)
    r.check('copie v1 locale remplacee par la v2 du Cloud',
            out['plan'] == cl)

    print('[Sans planning dans le Cloud]')
    out = run(loc, None)
    r.check('planning local garde', out['plan'] == loc)

    print('[Reglages : le plus recent gagne toujours]')
    out = run(loc, None, {'justdo-cfg': {'ts': 1, 'x': 'local'}},
              {'justdo-cfg': {'ts': 2, 'x': 'cloud'}})
    r.check('reglages du Cloud plus recents appliques',
            (out['cfg'] or {}).get('x') == 'cloud', out['cfg'])

    print('[Reglages propres a l\'appareil]')
    out = run(loc, None, {'justdo-plan-remind': {'on': True, 'lead': 5}},
              {'justdo-plan-remind': {'on': False, 'lead': 0}})
    r.check('les rappels ne viennent pas du Cloud', b.ev(
        "JSON.parse(localStorage.getItem('justdo-plan-remind')).on") is True)

    print('[Planning : taches et coches modifiees sur les deux appareils]')
    D = '2026-12-12'
    def tk(i, ts, **k):
        d = {'id': i, 'title': 'Tache ' + i, 'start': None, 'end': None,
             'cat': 'task', 'done': False, 'struck': False, 'ts': ts}
        d.update(k)
        return d
    pc = v2(5000, {D: [tk('T1', 100), tk('T2', 900, title='Renomme PC'),
                       tk('T3', 100)]},
            {D: {'s1': True, 's2': True}})
    pc['doneTs'] = {D + '|s1': 100, D + '|s2': 800}
    tel = v2(4000, {D: [tk('T1', 700, done=True), tk('T2', 300)]},
             {D: {'s1': True}})
    tel['removed'] = {'T3': 600}
    tel['doneTs'] = {D + '|s1': 50, D + '|s2': 700}
    p = run(pc, tel)['plan']
    t = {x['id']: x for x in p['agenda'].get(D, [])}
    r.check('tache cochee sur le telephone : cochee sur le PC',
            t.get('T1', {}).get('done') is True, t.get('T1'))
    r.check('renommage plus recent du PC garde',
            t.get('T2', {}).get('title') == 'Renomme PC', t.get('T2'))
    r.check('tache supprimee sur le telephone : supprimee sur le PC',
            'T3' not in t, sorted(t))
    r.check('creneau decoche plus tot ne se recoche pas, coche recente gardee',
            p['done'].get(D) == {'s1': True, 's2': True}, p['done'])
    tel['doneTs'][D + '|s2'] = 9000
    p = run(pc, tel)['plan']
    r.check('creneau decoche plus recemment sur le telephone : decoche',
            p['done'].get(D) == {'s1': True}, p['done'])

    print('[Controles et examens (v1.9.0)]')
    def ex(i, ts, **k):
        return dict({'id': 'ex_' + i, 'kind': 'test', 'subject': 'Maths',
                     'topic': '', 'date': '2027-01-14', 'start': None,
                     'end': None, 'offs': [7, 3, 1], 'dur': 45, 'ts': ts}, **k)
    def rv(i, n, ts):
        return tk('rv_%s_%d' % (i, n), ts, cat='prod')
    pc = dict(v2(5000, {D: [rv('a', 7, 100), rv('b', 7, 100)]}, {}),
              exams=[ex('a', 100), ex('b', 100), ex('c', 900, topic='Suites')])
    tel = dict(v2(4000, {D: [rv('a', 7, 100), rv('d', 7, 200)]}, {}),
               exams=[ex('a', 700, date='2027-01-21'), ex('c', 300),
                      ex('d', 200, subject='SVT')],
               deleted={'ex_b': 600, 'rv_b_7': 600})
    p = run(pc, tel)['plan']
    e = {x['id'][3:]: x for x in p.get('exams', [])}
    r.check('controle ajoute sur le telephone : aussi sur le PC, avec sa revision',
            e.get('d', {}).get('subject') == 'SVT' and
            'rv_d_7' in [x['id'] for x in p['agenda'].get(D, [])], sorted(e))
    r.check('pour chacun, le changement le plus recent gagne',
            e.get('a', {}).get('date') == '2027-01-21' and
            e.get('c', {}).get('topic') == 'Suites', e)
    r.check('supprime sur le telephone : supprime sur le PC, avec sa revision',
            'b' not in e and 'rv_b_7' not in [
                x['id'] for x in p['agenda'].get(D, [])], sorted(e))
    # l'autre appareil n'a pas encore la v1.9.0 : sa copie, plus recente,
    # n'a pas de liste de controles
    p = run(pc, v2(9000, {D: [rv('a', 7, 100)]}, {}, wake='06:15'))['plan']
    r.check('appareil encore en v1.8.0 : aucun controle perdu',
            sorted(x['id'] for x in p.get('exams', [])) == [
                'ex_a', 'ex_b', 'ex_c'] and p['config']['wake'] == '06:15',
            p.get('exams'))

    print('[Activites de sport reglees avant la date de changement]')
    defs = [{'id': i, 'name': i, 'color': '#ffffff'} for i in
            ['push', 'pull', 'legs', 'cardio', 'other']]
    mine = [{'id': 'u1', 'name': 'Upper', 'color': '#ff6b6b'},
            {'id': 'l1', 'name': 'Lower', 'color': '#6c8cff'}]
    out = run(loc, None, {'justdo-cfg': {'sessions': defs}},
              {'justdo-cfg': {'sessions': mine}})
    r.check('telephone : activites du PC (Upper/Lower) recues',
            [x['name'] for x in (out['cfg'] or {}).get('sessions', [])] ==
            ['Upper', 'Lower'], out['cfg'])
    out = run(loc, None, {'justdo-cfg': {'sessions': mine}},
              {'justdo-cfg': {'sessions': defs}})
    r.check('PC : ses activites gardees face aux activites par defaut',
            [x['name'] for x in out['cfg']['sessions']] == ['Upper', 'Lower'])

    print('[Tableaux perso (v1.10.0)]')
    J1 = '2026-12-10'

    def tb(i, ts, **k):
        return dict({'id': i, 'name': i, 'type': 'hours', 'goal': 1, 'max': None,
                     'unit': '', 'color': '#6c8cff', 'icon': '', 'at': 10,
                     'ts': ts}, **k)

    def reg(ts, *u, **k):
        return dict({'sessions': mine, 'trackers': list(u), 'trkDel': {},
                     'custom': None, 'ts': ts}, **k)

    def fusion(l, c, dl=None, dc=None, suppr=None, restaure=False):
        # reglages et notes des deux appareils -> (reglages, notes, change ?)
        return b.ev("""(function(l,c,dl,dc,del,opts){
          var set=function(k,v){localStorage.setItem(k,JSON.stringify(v));};
          set('justdo-cfg',l); set('justdo-data',dl); set('justdo-data-deleted',{});
          var ch=window.__merge({'justdo-cfg':c,'justdo-data':dc,
            'justdo-data-deleted':del}, opts);
          var get=function(k){return JSON.parse(localStorage.getItem(k));};
          return {cfg:get('justdo-cfg'),data:get('justdo-data'),ch:ch};
        })(%s,%s,%s,%s,%s,%s)""" % (J(l), J(c), J(dl or {}), J(dc or {}),
                                  J(suppr or {}), J({'restore': restaure})))

    def noms(o):
        return [x['name'] for x in o['cfg']['trackers']]

    o = fusion(reg(500, tb('t_aaaa', 500, name='Lecture')),
               reg(400, tb('t_bbbb', 400, name='Eau', at=5)))
    r.check('un tableau cree sur chaque appareil : les deux restent',
            noms(o) == ['Eau', 'Lecture'], noms(o))
    r.check('... et la fusion devient la version la plus recente',
            o['cfg']['ts'] == 501, o['cfg']['ts'])
    r.check('deuxieme passage : rien ne change', not fusion(
        o['cfg'], o['cfg'])['ch'] and fusion(o['cfg'], reg(400, tb(
            't_bbbb', 400, name='Eau', at=5)))['cfg'] == o['cfg'])
    # les deux appareils arrivent au meme resultat
    o2 = fusion(reg(400, tb('t_bbbb', 400, name='Eau', at=5)),
                reg(500, tb('t_aaaa', 500, name='Lecture')))
    r.check('dans l\'autre sens : le meme resultat', o2['cfg'] == o['cfg'], o2['cfg'])
    o = fusion(reg(500, tb('t_aaaa', 300, name='PC'), tb('t_bbbb', 500, name='B')),
               reg(400, tb('t_aaaa', 400, name='Telephone'), tb('t_bbbb', 100, name='vieux')))
    r.check('chaque tableau prend son changement le plus recent',
            noms(o) == ['Telephone', 'B'], noms(o))
    n1 = {'t_aaaa': {J1: {'value': 1, 'cat': None, 'k': 'hours', 'ts': 200}}}
    o = fusion(reg(300, tb('t_aaaa', 300)), reg(400, trkDel={'t_aaaa': 400}),
               n1, {}, {'t_aaaa|' + J1: 400})
    r.check('supprime sur le telephone : supprime ici, avec ses notes',
            noms(o) == [] and not o['data'].get('t_aaaa') and
            o['cfg']['trkDel'] == {}, o)
    # date recente : la trace de la suppression est gardee
    T = b.ev('Date.now()')
    o = fusion(reg(300, tb('t_aaaa', 300)), reg(T, trkDel={'t_aaaa': T}), n1, {},
               {'t_aaaa|' + J1: T})
    r.check('... et la trace reste, pour les autres appareils',
            noms(o) == [] and o['cfg']['trkDel'] == {'t_aaaa': T}, o['cfg'])
    o = fusion(reg(T + 9, tb('t_aaaa', T + 9, name='Garde')),
               reg(T, trkDel={'t_aaaa': T}))
    r.check('modifie ici apres la suppression : il reste', noms(o) == ['Garde']
            and o['cfg']['trkDel'] == {}, o['cfg'])

    print('[Tableaux perso : un appareil encore en v1.9.0]')
    # la 1.9.0 garde un seul tableau, « custom », en heures ou oui / non
    CODE = tb('custom', 300, name='Code', type='number', goal=35, max=40, at=0)
    MIR = {'name': 'Code', 'type': 'binary', 'goal': 2, 'color': '#6c8cff'}
    ici = reg(300, CODE, tb('t_aaaa', 200, name='Lecture'), custom=MIR)
    sc = {'custom': {J1: {'value': 36, 'vs': [30, 36], 'cat': None, 'k': 'number',
                          'm': 40, 'ts': 250}}}

    def vieux(ts, custom):
        return {'sessions': defs, 'custom': custom, 'ts': ts}
    o = fusion(ici, vieux(900, MIR), sc, {})
    u = o['cfg']['trackers']
    r.check('ses reglages plus recents ne font perdre aucun tableau', noms(o) == [
        'Code', 'Lecture'] and [u[0]['type'], u[0]['goal'], u[0]['max']] == [
        'number', 35, 40] and o['data']['custom'] == sc['custom'], o['cfg'])
    r.check('... mais ses activites de sport sont prises',
            [x['id'] for x in o['cfg']['sessions']][0] == 'push' and
            o['cfg']['ts'] > 900, o['cfg']['ts'])
    o = fusion(ici, vieux(900, dict(MIR, type='hours', goal=1)), sc, {})
    r.check('copie d\'avant le changement de type : « En nombre » reste',
            o['cfg']['trackers'][0]['type'] == 'number', o['cfg']['trackers'][0])
    o = fusion(ici, vieux(900, dict(MIR, name='Permis', color='#ff6b6b')), sc, {})
    u = o['cfg']['trackers'][0]
    r.check('nom et couleur changes la-bas : pris, le type reste',
            [u['name'], u['color'], u['type'], u['max']] ==
            ['Permis', '#ff6b6b', 'number', 40], u)
    o = fusion(ici, vieux(900, None), sc, {})
    r.check('aucun tableau la-bas, mais des notes ici : rien n\'est supprime',
            noms(o) == ['Code', 'Lecture'], noms(o))
    o = fusion(ici, vieux(900, None), sc, {}, {'custom|' + J1: 900})
    r.check('supprime la-bas, avec ses notes : supprime ici, l\'autre reste',
            noms(o) == ['Lecture'] and not o['data'].get('custom'), o)
    o = fusion(reg(300, tb('t_aaaa', 200, name='Lecture')), vieux(900, MIR), {}, {})
    r.check('cree la-bas : ajoute ici', noms(o) == ['Code', 'Lecture'], noms(o))
    # la 1.9.0 a deja recu nos reglages : elle les garde en y touchant
    o = fusion(ici, dict(ici, sessions=defs, ts=900,
                         custom=dict(MIR, name='Conduite')), sc, {})
    r.check('nom change la-bas dans une copie complete : pris aussi',
            noms(o) == ['Conduite', 'Lecture'] and
            o['cfg']['trackers'][0]['type'] == 'number', noms(o))

    print('[Tableaux perso : copie du Cloud restauree]')
    o = fusion(reg(T, trkDel={'t_aaaa': T}), reg(300, tb('t_aaaa', 300, name='Lecture')),
               {}, n1, {'t_aaaa|' + J1: T}, restaure=True)
    r.check('un tableau supprime revient, avec ses notes', noms(o) == ['Lecture']
            and o['data']['t_aaaa'][J1]['value'] == 1 and
            o['cfg']['trkDel'] == {}, o)

    print('[Journees reussies (v1.16.0)]')
    def jr(**k):
        return {'v': 1, 'd': {'%s-%s-%s' % (x[1:5], x[5:7], x[7:9]): v for x, v in k.items()}}
    lire = "JSON.parse(localStorage.getItem('justdo-jours'))"
    mien = jr(j20261212={'n': 3, 'f': 3, 'w': 1, 'ts': 900}, j20261211={'n': 2, 'f': 0, 'w': 0, 'ts': 100})
    sien = jr(j20261211={'n': 2, 'f': 2, 'w': 1, 'ts': 300}, j20261210={'n': 1, 'f': 1, 'w': 1, 'ts': 50},
              j20261212={'n': 3, 'f': 1, 'w': 0, 'ts': 200})
    run(loc, None, {'justdo-jours': mien}, {'justdo-jours': sien})
    o = b.ev(lire)
    r.check('chaque jour garde son dernier resultat', {k: v['w'] for k, v in o['d'].items()} == {
        '2026-12-10': 1, '2026-12-11': 1, '2026-12-12': 1}, o)
    r.check('deuxieme passage : rien ne change', run(None, None, {}, {'justdo-jours': sien})['changed'] is False)
    run(loc, None, {'justdo-jours': mien})
    r.check('un compte sans journee : celles de l\'appareil restent', b.ev(lire) == mien, b.ev(lire))
    run(loc, None, {'justdo-jours': jr(j20261212={'n': 2, 'f': 0, 'w': 0, 'ts': 100})},
        {'justdo-jours': jr(j20261212={'n': 2, 'f': 0, 'w': 0, 'p': 1, 'ts': 200})})
    r.check('« Mon plan normal », touche sur l\'autre appareil, suit ici',
            b.ev(lire)['d']['2026-12-12'].get('p') == 1, b.ev(lire))

    print('[Taches Pomodoro modifiees sur les deux appareils]')
    def task(i, ts, **k):
        d = {'id': i, 'txt': 'Tache ' + i, 'note': '', 'est': 2, 'done': 0,
             'checked': False, 'ts': ts}
        d.update(k)
        return d
    out = run(loc, None,
              {'justdo-pomo-tasks': [task('P1', 100), task('P2', 500, done=1),
                                     task('P3', 100)]},
              {'justdo-pomo-tasks': [task('P1', 400, done=2, checked=True),
                                     task('P2', 200),
                                     task('P4', 300)],
               'justdo-pomo-deleted': ['P3']})
    tk = {x['id']: x for x in b.ev(
        "JSON.parse(localStorage.getItem('justdo-pomo-tasks'))")}
    r.check('tache cochee sur le telephone : cochee sur le PC',
            tk.get('P1', {}).get('checked') is True and tk['P1']['done'] == 2,
            tk.get('P1'))
    r.check('changement plus recent du PC garde', tk.get('P2', {}).get(
        'done') == 1, tk.get('P2'))
    r.check('nouvelle tache du telephone ajoutee, tache supprimee retiree',
            sorted(tk) == ['P1', 'P2', 'P4'], sorted(tk))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
