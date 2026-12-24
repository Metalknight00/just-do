# @version-1.7.0
# Mise a jour depuis la 1.7.0 : un planning fait avec la vraie 1.7.0 (cours,
# sport a heures fixes, creneau renomme, sport deplace, propositions
# retirees, coches) ne doit pas changer a l'ouverture de la version
# actuelle. Ensuite, changer la journee type ne fait revenir ni ce qui a
# ete retire, ni disparaitre ce qui a ete ecrit a la main.
# Le lanceur (run.py) sert la 1.7.0 a part, tiree de l'historique git.
import json
import sys
from cdp import Browser, Report
from outils import (URL, V170_URL, J, block_supabase, click, fill, has, plan,
                    DEPART_FAIT, FETE_VUE)

r = Report()
b = Browser(1280, 900)
READY = ("localStorage.setItem('justdo-lang','%s');"
         "localStorage.setItem('justdo-seen-version','9.9.9');" + DEPART_FAIT +
         FETE_VUE)
JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']


def semaine(p):
    """La semaine type, telle qu'elle se voit : type, titre, heures."""
    return [[(s['type'], s['title'], s['start'], s['end']) for s in d]
            for d in p['routine']]


def sport(w):
    """Jours ou il y a du sport."""
    return [d for d in range(7) if any(s[0] == 'sport' for s in w[d])]


def ecart(a, z):
    """Ce qui a change entre deux semaines, en clair."""
    out = []
    for d in range(7):
        for s in a[d]:
            if s not in z[d]:
                out.append('-%s %s %d:%02d' % (JOURS[d][:3], s[1], s[2] // 60, s[2] % 60))
        for s in z[d]:
            if s not in a[d]:
                out.append('+%s %s %d:%02d' % (JOURS[d][:3], s[1], s[2] // 60, s[2] % 60))
    return out


def jour_de(d):
    """Affiche le jour d de la semaine en cours (0 = lundi)."""
    # version 1.11.0 : la semaine en 7 touches ; avant : fleches
    b.ev("(function(){var s=document.querySelectorAll('#plan-view .pl-sd')[%d];"
         "if(s){s.click();return true;}"
         "var c=(new Date().getDay()+6)%%7,n=%d-c;var a=n<0?'prev':'next';"
         "for(var i=0;i<Math.abs(n);i++) document.querySelector("
         "'#plan-view [data-act=\"'+a+'\"]').click();return true;})()" % (d, d))
    b.wait(0.5)


def aujourdhui():
    b.ev("setView('home');setView('plan');true")
    b.wait(0.4)


def creneau(d, titre, debut=None):
    """Identifiant d'un creneau de la semaine type."""
    for s in plan(b)['routine'][d]:
        if s['title'] == titre and (debut is None or s['start'] == debut):
            return s['id']
    raise RuntimeError('creneau introuvable : %s %s' % (JOURS[d], titre))


def ouvre(d, titre, debut=None):
    aujourdhui()
    jour_de(d)
    sid = creneau(d, titre, debut)
    ok = click(b, '#plan-view [data-act="slot"][data-id="%s"]' % sid)
    b.wait(0.35)
    if not ok or not has(b, 'dialog[open] form'):
        raise RuntimeError('fenetre du creneau : %s %s' % (JOURS[d], titre))
    return sid


def enregistre():
    b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
    b.wait(0.35)


def retire(d, titre, debut=None):
    ouvre(d, titre, debut)
    click(b, 'dialog[open] [data-x="del"]')
    b.wait(0.35)


ICS = """BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:a@t
DTSTART:20261207T080000
DTEND:20261207T100000
SUMMARY:Maths
LOCATION:B12
END:VEVENT
BEGIN:VEVENT
UID:b@t
DTSTART:20261208T080000
DTEND:20261208T120000
SUMMARY:Physique
END:VEVENT
BEGIN:VEVENT
UID:d@t
DTSTART:20261208T130000
DTEND:20261208T170000
SUMMARY:SVT
END:VEVENT
BEGIN:VEVENT
UID:c@t
DTSTART:20261210T100000
DTEND:20261210T160000
SUMMARY:Anglais
END:VEVENT
END:VCALENDAR
"""

try:
    block_supabase(b)
    print('[Version 1.7.0 : le planning de la personne]')
    b.goto(V170_URL)
    b.ev(READY % 'fr' + 'true')
    b.reload()
    b.wait(0.8)
    r.check('v1.7.0 chargee', b.ev("APP_VERSION") == '1.7.0', b.ev("APP_VERSION"))
    b.ev("setView('plan');true")
    b.wait(0.5)
    b.ev("(function(txt){var inp=document.querySelector("
         "'#plan-view input[data-in=\"ics\"]');var dt=new DataTransfer();"
         "dt.items.add(new File([txt],'edt.ics',{type:'text/calendar'}));"
         "inp.files=dt.files;inp.dispatchEvent(new Event('change',"
         "{bubbles:true}));return true;})(%s)" % J(ICS))
    b.until("!!document.querySelector('#plan-view .pl-sc-review')", 8)
    click(b, '#plan-view [data-act="saveReview"]')
    b.wait(0.5)
    click(b, '#plan-view [data-act="sportMode"][data-v="fixed"]')
    b.wait(0.3)
    fill(b, '#plan-view [data-cfg="travel"]', '30')
    click(b, '#plan-view [data-act="generate"]')
    b.wait(0.8)
    p = plan(b)
    r.check('semaine creee avec cours et sport a heures fixes',
            p and len(p['timetable']['classes']) == 4 and
            p['config']['sportMode'] == 'fixed' and [
                d for d in range(7) if any(s['type'] == 'sport' for s in p['routine'][d])]
            == [1, 3, 5], p and (p['timetable']['classes'], [
                (JOURS[d], s['title'], s['start']) for d in range(7)
                for s in p['routine'][d] if s['type'] == 'sport']))

    # ce que la personne change, « chaque semaine »
    libre = [s for s in p['routine'][2] if s['type'] == 'prod'][0]
    ouvre(2, libre['title'], libre['start'])
    fill(b, 'dialog[open] input[name="title"]', 'Révision SVT')
    enregistre()
    ouvre(1, 'Sport')
    fill(b, 'dialog[open] input[name="start"]', '19:45')
    fill(b, 'dialog[open] input[name="end"]', '20:45')
    enregistre()
    retire(2, 'Déjeuner')
    retire(3, 'Sport')
    retire(6, 'Temps libre / Famille')
    # coche du jour, et un creneau retire seulement aujourd'hui
    aujourdhui()
    b.ev("(function(){var e=document.querySelector('#plan-view "
         "[data-act=\"tick\"]:not([disabled])');if(e) e.click();return !!e;})()")
    b.wait(0.3)
    old_raw = b.ev("localStorage.getItem('justdo-discipline-plan')")
    old = json.loads(old_raw)
    avant = semaine(old)
    r.check('modifications faites en 1.7.0', any(
        s[1] == 'Révision SVT' for s in avant[2]) and
        [s for s in avant[1] if s[0] == 'sport'] == [('sport', 'Sport', 1185, 1245)] and
        not any(s[1] == 'Déjeuner' for s in avant[2]) and
        not any(s[0] == 'sport' for s in avant[3]) and
        not any(s[0] == 'hobby' for s in avant[6]) and old['done'])

    # un second planning, plus simple : sport « a placer » (3 seances), dont
    # une retiree de la semaine
    b.ev("localStorage.removeItem('justdo-discipline-plan');true")
    b.reload()
    b.wait(0.6)
    b.ev("setView('plan');true")
    b.wait(0.4)
    click(b, '#plan-view [data-act="noclass"]')
    b.wait(0.4)
    click(b, '#plan-view [data-act="generate"]')
    b.wait(0.7)
    sp = [d for d, l in enumerate(plan(b)['routine'])
          if any(s['type'] == 'sport' for s in l)]
    retire(sp[0], 'Sport')
    auto_raw = b.ev("localStorage.getItem('justdo-discipline-plan')")
    auto = semaine(json.loads(auto_raw))
    r.check('second planning : 3 seances, une retiree', len(sp) == 3 and
            sport(auto) == sp[1:], sp)
    r.check('1.7.0 sans erreur', not b.errors, b.errors[:2])
    b.shot('reprise-1-v170')

    for lang in ('fr', 'en'):
        print('[Version actuelle, premiere ouverture : %s]' % lang)
        b.goto(URL)
        b.ev("localStorage.clear();" + READY % lang +
             "localStorage.setItem('justdo-discipline-plan',%s);true" % J(old_raw))
        b.reload()
        b.wait(1.2)
        new = plan(b)
        apres = semaine(new)
        r.check('la semaine n\'a pas change', apres == avant, ecart(avant, apres))
        r.check('coches gardees', new['done'] == old['done'])
        r.check('date de modification gardee (synchro)', new['updated'] == old['updated'])
        r.check('la journee type suit le sport deplace : mardi 19:45',
                new['config']['fixedSport'][1]['start'] == '19:45' and
                new['config']['fixedSport'][1]['duration'] == 60 and
                new['config']['fixedSport'][3]['start'] == '18:00',
                new['config']['fixedSport'][1])
        b.reload()
        b.wait(0.8)
        r.check('ni a l\'ouverture suivante', semaine(plan(b)) == avant,
                ecart(avant, semaine(plan(b))))

        print('[Puis elle change l\'heure du diner dans sa journee type]')
        b.ev("setView('plan');true")
        b.wait(0.5)
        click(b, '#plan-view [data-act="rhythm"]')
        b.wait(0.5)
        fill(b, '#plan-view [data-cfg="dinner"]', '20:30')
        b.wait(0.6)
        s2 = semaine(plan(b))
        noms = {'fr': ('Déjeuner', 'Dîner & déconnexion', 'Sport'),
                'en': ('Lunch', 'Dinner & unwind', 'Workout')}[lang]
        r.check('« Révision SVT » toujours la, a la meme heure',
                [s for s in s2[2] if s[1] == 'Révision SVT'] ==
                [s for s in avant[2] if s[1] == 'Révision SVT'], s2[2])
        r.check('sport du mardi toujours a 19:45', [s[2:] for s in s2[1] if
                s[0] == 'sport'] == [(1185, 1245)], s2[1])
        r.check('le sport retire du jeudi ne revient pas', sport(s2) == [1, 5],
                sport(s2))
        r.check('le dejeuner retire ne revient pas', not any(
            s[0] == 'meal' and s[2] < 900 for s in s2[2]), s2[2])
        r.check('le loisir retire ne revient pas', not any(
            s[0] == 'hobby' for s in s2[6]), s2[6])
        r.check('les dejeuners des autres jours ne bougent pas', all(any(
            s[0] == 'meal' and s[2] < 900 for s in s2[d]) == any(
            s[0] == 'meal' and s[2] < 900 for s in avant[d]) for d in range(7)))
        r.check('le diner suit : 20:30', all((1230, 1275) in [
            s[2:] for s in s2[d] if s[0] == 'meal'] for d in (0, 2, 3, 4, 5, 6)),
            [[s for s in s2[d] if s[0] == 'meal'] for d in range(7)])
        r.check('reveil et coucher : un par jour', all(len([
            s for s in s2[d] if s[0] == 'sleep']) == 2 for d in range(7)))
    b.shot('reprise-2-actuelle')

    print('[Version actuelle : le second planning]')
    b.ev("localStorage.clear();" + READY % 'fr' +
         "localStorage.setItem('justdo-discipline-plan',%s);true" % J(auto_raw))
    b.reload()
    b.wait(1)
    r.check('la semaine n\'a pas change', semaine(plan(b)) == auto,
            ecart(auto, semaine(plan(b))))
    b.ev("setView('plan');true")
    b.wait(0.4)
    click(b, '#plan-view [data-act="rhythm"]')
    b.wait(0.4)
    fill(b, '#plan-view [data-cfg="dinner"]', '20:00')
    b.wait(0.5)
    w = semaine(plan(b))
    r.check('diner a 20:00, toujours 2 seances, pas le jour retire',
            len(sport(w)) == 2 and sp[0] not in sport(w) and
            all((1200, 1245) in [s[2:] for s in w[d]] for d in range(7)),
            (sp, sport(w)))
    b.ev("document.querySelector('#plan-view [data-act=\"back\"]').click();true")
    b.wait(0.4)
    d1 = sport(w)[0]
    ouvre(d1, 'Sport')
    click(b, 'dialog[open] input[name="scope"][value="week"]')
    click(b, 'dialog[open] [data-x="del"]')
    b.wait(0.4)
    w = semaine(plan(b))
    r.check('une seance retiree dans cette version : il en reste une',
            len(sport(w)) == 1, sport(w))
    aujourdhui()
    click(b, '#plan-view [data-act="rhythm"]')
    b.wait(0.4)
    r.check('la journee type dit : 1 seance par semaine', b.ev(
        "(document.querySelector('#plan-view [data-cfg=\"sportCount\"]')||{})"
        ".value") == '1')
    fill(b, '#plan-view [data-cfg="wake"]', '07:00')
    b.wait(0.5)
    w = semaine(plan(b))
    r.check('reveil a 7:00 : elle ne revient pas un autre jour',
            len(sport(w)) == 1 and d1 not in sport(w) and sp[0] not in sport(w),
            sport(w))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
