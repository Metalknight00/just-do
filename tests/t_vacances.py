# Vacances scolaires (v1.8.0) : choix de la zone, cours et trajets caches
# pendant les vacances, calendrier integre (hors ligne) puis officiel, periode
# ajoutee a la main, et aucun rappel de cours ces jours-la.
# La page croit etre le lundi 1er mars 2027 a 15:00 : vacances d'hiver en zone
# B (20 fevrier - 7 mars), pas en zone A ni C.
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, DEPART_FAIT, FETE_VUE, PUSH_ABO, block_supabase,
                    click, fill, has, horloge_le, mock_supabase, plan, sb_calls,
                    text)

b = Browser(1280, 900)
r = Report()
P = '#plan-view '

# faux calendrier officiel : localStorage.__edu = '1' ; sinon injoignable
EDU = r"""
(function () {
  var f = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : u.url;
    if (url.indexOf('data.education.gouv.fr') < 0) return f(u, o);
    var l = JSON.parse(sessionStorage.getItem('__eduUrls') || '[]');
    l.push(url);
    sessionStorage.setItem('__eduUrls', JSON.stringify(l));
    if (localStorage.getItem('__edu') !== '1')
      return Promise.reject(new TypeError('Failed to fetch'));
    var x = function (d, s, e, p) {
      return { description: d, start_date: s, end_date: e, population: p || '-' }; };
    return Promise.resolve(new Response(JSON.stringify({ results: [
      x("Vacances d'Hiver", '2027-02-19T23:00:00+00:00', '2027-03-07T23:00:00+00:00'),
      x('Vacances de Printemps', '2027-04-16T22:00:00+00:00', '2027-05-02T22:00:00+00:00'),
      x('Pont de test', '2027-03-17T23:00:00+00:00', '2027-03-19T23:00:00+00:00'),
      x('Prérentrée', '2027-08-30T22:00:00+00:00', '2027-08-31T22:00:00+00:00', 'Enseignants')
    ] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
  };
})();
"""


def creneau(i, d, typ, titre, s, e, **k):
    return dict({'id': '%s%d' % (i, d), 'type': typ, 'title': titre,
                 'start': s, 'end': e}, **k)


PLAN = {
    'version': 2, 'wk': 1, 'mode': 'plan', 'updated': 1, 'agenda': {},
    'config': {'wake': '07:00', 'sleep': '23:00', 'dinner': '19:30', 'travel': 30,
               'sportCount': 0, 'focusMax': 1, 'hobbies': []},
    'timetable': {'source': 'manual', 'updated': 1, 'classes': [
        {'id': 'k%d' % d, 'day': d, 'start': 960, 'end': 1080,
         'subject': 'Physique', 'room': 'C4', 'color': '#6fa8ff'}
        for d in range(5)]},
    'routine': [[creneau('t', d, 'travel', 'Trajet', 930, 960, gen=True)] * (d < 5) +
                [creneau('p', d, 'prod', 'Relire le cours', 1140, 1200, user=True)]
                for d in range(7)],
}


def montre():
    b.ev("setView('home');setView('plan');true")
    b.wait(0.35)


def jour():
    return b.ev("(document.querySelector('#plan-view .pl-sc-board')||{}).innerText||''")


def semaine():
    """Jours de la semaine affichee ou le cours apparait."""
    return b.ev("Array.from(document.querySelectorAll('#plan-view .pl-week-day'))"
                ".map(function(e){return e.innerText.indexOf('Physique')>=0?1:0;})")


try:
    mock_supabase(b)
    for src in (horloge_le('2027-03-01'), PUSH_ABO, EDU):
        b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
    b.goto(URL)
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','9.9.9');"
         "localStorage.setItem('__permAnswer','granted');" + DEPART_FAIT + FETE_VUE +
         "localStorage.setItem('justdo-discipline-plan',%s);true" % J(J(PLAN)))
    b.reload()
    b.wait(0.7)
    montre()

    print('[Sans zone : la question, une fois]')
    r.check('les cours sont affiches', 'Physique' in jour() and 'Trajet' in jour())
    r.check('question « Vacances scolaires »', 'Choisis ta zone' in
            text(b, P + '.pl-holi-ask'))
    r.check('aide : villes de chaque zone', 'Montpellier' in b.ev(
        "document.querySelector('#plan-view .pl-holi-help').textContent"))
    r.check('aucune requete tant que rien n\'est choisi', not b.ev(
        "sessionStorage.getItem('__eduUrls')"))
    b.shot('vacances-1-question')
    click(b, P + '[data-act="holLater"]')
    b.wait(0.3)
    r.check('Plus tard : la question s\'en va', not has(b, P + '.pl-holi-ask'))

    print('[Zone A : pas en vacances le 1er mars]')
    b.reload()
    b.wait(0.6)
    montre()
    click(b, P + '[data-act="holZone"][data-v="Zone A"]')
    b.wait(0.4)
    r.check('zone enregistree, question finie', plan(b)['config']['holiZone'] ==
            'Zone A' and not has(b, P + '.pl-holi-ask'))
    r.check('cours toujours la', 'Physique' in jour())

    print('[Zone B : vacances d\'hiver, hors ligne]')
    click(b, P + '[data-act="rhythm"]')
    b.wait(0.4)
    fill(b, P + '[data-cfg="holiZone"]', 'Zone B')
    b.wait(0.4)
    lst = text(b, P + '.pl-holi-list')
    r.check('prochaines vacances dans la journee type', all(x in lst for x in (
        'Vacances d\'Hiver', 'Vacances de Printemps', 'Pont de l\'Ascension')), lst)
    urls = b.ev("JSON.parse(sessionStorage.getItem('__eduUrls')||'[]')") or []
    r.check('la demande au calendrier officiel ne contient que la zone et une date',
            urls and 'Zone%20B' in urls[-1] and 'zones' in urls[-1] and
            len(urls[-1]) < 420, urls[-1:])
    b.shot('vacances-2-reglage')
    click(b, P + '[data-act="back"]')
    b.wait(0.4)
    tx = jour()
    r.check('cours et trajet caches', 'Physique' not in tx and 'Trajet' not in tx)
    r.check('le reste de la journee est garde', 'Relire le cours' in tx)
    ban = text(b, P + '.pl-holi')
    r.check('bandeau : nom et dernier jour', 'Vacances d\'Hiver' in ban and
            '7 mars' in ban and 'pas de cours' in ban, ban)
    b.shot('vacances-3-jour')
    click(b, P + '[data-act="view"][data-v="week"]')
    b.wait(0.4)
    n = b.ev("document.querySelectorAll('#plan-view .pl-week .is-holi').length")
    r.check('vue Semaine : cours caches',
            'Physique' not in text(b, P + '.pl-week'), n)
    click(b, P + '[data-act="next"]')
    b.wait(0.5)
    r.check('semaine de la rentree (8 mars) : cours revenus',
            text(b, P + '.pl-week').count('Physique') == 5,
            text(b, P + '.pl-week').count('Physique'))
    click(b, P + '[data-act="view"][data-v="month"]')
    b.wait(0.4)
    n = b.ev("document.querySelectorAll('#plan-view .pl-month .is-holi').length")
    r.check('vue Mois : les 7 premiers jours de mars au moins sont marques',
            7 <= n <= 14, n)
    b.shot('vacances-4-mois')

    print('[Periode ajoutee a la main]')
    click(b, P + '[data-act="view"][data-v="week"]')
    b.wait(0.3)
    click(b, P + '[data-act="rhythm"]')
    b.wait(0.3)
    fill(b, P + '[data-hol="title"]', 'Stage <b>x</b>')
    fill(b, P + '[data-hol="s"]', '2027-03-12')
    fill(b, P + '[data-hol="e"]', '2027-03-10')   # dates inversees
    click(b, P + '[data-act="holAdd"]')
    b.wait(0.3)
    hc = plan(b)['config']['holiCustom']
    r.check('dates remises dans l\'ordre', [(h['s'], h['e']) for h in hc] ==
            [('2027-03-10', '2027-03-12')], hc)
    r.check('titre affiche en texte', 'Stage <b>x</b>' in
            text(b, P + '.pl-holi-list'))
    click(b, P + '[data-act="back"]')
    b.wait(0.4)
    r.check('stage : 2 jours de cours sur 5',
            text(b, P + '.pl-week').count('Physique') == 2,
            text(b, P + '.pl-week').count('Physique'))

    print('[Rappels : pas de cours pendant les vacances]')
    click(b, P + '[data-act="view"][data-v="day"]')
    b.wait(0.3)
    click(b, P + '[data-act="remind"]')
    b.wait(0.3)
    b.ev("(function(){var f=document.querySelector('dialog[open] form');"
         "if(!f.elements.on.checked) f.elements.on.click();"
         "['prod','sport','task','other'].forEach(function(k){"
         "f.elements['k-'+k].checked=false;});"
         "f.elements['k-school'].checked=true;f.requestSubmit();return true;})()")
    ok = b.until("JSON.parse(sessionStorage.getItem('__sb')||'[]').some("
                 "function(c){return c.path==='/rest/v1/rpc/push_plan_set' && "
                 "JSON.parse(c.body).p_events.length>0;})", 10)
    ev = [json.loads(c['body'])['p_events'] for c in sb_calls(b)
          if c['path'] == '/rest/v1/rpc/push_plan_set'] if ok else [[]]
    # (le reste de la liste : le programme du matin, une ligne par jour)
    jours = sorted(x['k'].split('|')[0] for x in ev[-1] if '|c:' in x['k'])
    r.check('14 jours de rappels : cours des 8 et 9 mars seulement',
            jours == ['2027-03-08', '2027-03-09'],
            jours or [x['k'] for x in ev[-1]])

    print('[Calendrier officiel]')
    b.ev("localStorage.setItem('__edu','1');true")
    b.reload()
    ok = b.until("(JSON.parse(localStorage.getItem('justdo-holidays')||'{}')"
                 ".list||[]).length>0", 6)
    h = b.ev("JSON.parse(localStorage.getItem('justdo-holidays')||'{}')")
    r.check('recu et garde sur l\'appareil, dates francaises', ok and
            h['zone'] == 'Zone B' and {(x['title'], x['s'], x['e'])
                                       for x in h['list']} == {
        ('Vacances d\'Hiver', '2027-02-20', '2027-03-07'),
        ('Vacances de Printemps', '2027-04-17', '2027-05-02'),
        ('Pont de test', '2027-03-18', '2027-03-19')}, h)

    print('[Hors de France]')
    montre()
    click(b, P + '[data-act="rhythm"]')
    b.wait(0.3)
    fill(b, P + '[data-cfg="holiZone"]', 'none')
    b.wait(0.3)
    click(b, P + '[data-act="back"]')
    b.wait(0.4)
    r.check('aucune zone : cours affiches, plus de question', 'Physique' in jour()
            and not has(b, P + '.pl-holi-ask'))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
