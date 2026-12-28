# Parcours complet sur ordinateur, en francais, pour quelqu'un qui avait la
# version 1.3.0 : pop-up des nouveautes, accueil, parametres, planning a
# partir d'un fichier .ics, vues, taches, Pomodoro, rangs, methodes, suivi,
# Mode Performance, anglais, pages tuto et confidentialite.
import datetime
import re
import sys
from cdp import Browser, Report
from outils import (URL, BASE, J, VERSION, annonces, block_supabase, vis,
                    click, has, plan)

b = Browser(1280, 900)
r = Report()
TODAY = datetime.date.today().isoformat()

ICS = """BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Test//FR
BEGIN:VEVENT
UID:1@test
DTSTART:20261207T080000
DTEND:20261207T100000
RRULE:FREQ=WEEKLY
SUMMARY:MATHEMATIQUES
LOCATION:Salle 12
END:VEVENT
BEGIN:VEVENT
UID:2@test
DTSTART:20261209T140000
DTEND:20261209T160000
RRULE:FREQ=WEEKLY
SUMMARY:HISTOIRE-GEOGRAPHIE
END:VEVENT
BEGIN:VEVENT
UID:3@test
DTSTART:20261211T100000
DTEND:20261211T120000
RRULE:FREQ=WEEKLY
SUMMARY:ANGLAIS LV1
END:VEVENT
END:VCALENDAR
""".replace('\n', '\r\n')


def ptext():
    return b.ev("document.getElementById('plan-view').innerText")


try:
    block_supabase(b)
    b.goto(URL)
    # quelqu'un qui se servait de la 1.3.0 : pas de premier lancement guide
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-visits','{\"count\":5,\"last\":\"\"}');"
         "localStorage.setItem('justdo-seen-version','1.3.0');true")
    b.reload()
    b.wait(1.5)

    print('[Lancement, version, pop-up]')
    r.check('ecran de lancement retire', b.ev(
        "(function(){var e=document.getElementById('boot');return !e || "
        "e.classList.contains('out') || getComputedStyle(e).visibility"
        "==='hidden';})()"))
    r.check('libelle v' + VERSION, 'v' + VERSION in (b.ev(
        "(document.querySelector('.ver')||{}).textContent||''") or ''))
    r.check('pop-up affichee', b.until("!!document.getElementById('maj-ov')", 6))
    secs = b.ev("Array.from(document.querySelectorAll('.maj-sec .maj-v'))"
                ".map(e=>e.textContent)")
    r.check('versions annoncees depuis la 1.3.0', secs == annonces('1.3.0'),
            secs)
    r.check('chaque version a ses nouveautes', b.ev(
        "Array.from(document.querySelectorAll('#maj-ov .maj-sec')).every("
        "function(s){return s.querySelectorAll('li').length>0;})"))
    r.check('pas de Discord dans la pop-up', 'discord' not in b.ev(
        "document.getElementById('maj-ov').innerText").lower())
    b.wait(0.8)
    b.shot('ordi-01-popup')
    click(b, '#maj-ok')
    b.until("!document.getElementById('maj-ov')", 4)

    print('[Accueil]')
    tiles = b.ev("Array.from(document.querySelectorAll('#home-view "
                 ".home-app')).map(e=>e.dataset.home)")
    r.check('tuiles sans Discord', 'plan' in tiles and 'discord' not in tiles,
            tiles)
    sub = b.ev("(document.querySelector('#home-view .home-feat .home-sub')"
               "||{}).textContent||''")
    r.check('Planifier : invitation a prendre l\'emploi du temps',
            'emploi du temps' in sub, sub)

    print('[Parametres]')
    b.ev("setView('settings');true")
    b.wait(0.5)
    r.check('pas de carte Discord', not has(b, '#st-discord'))
    r.check('carte Sauvegarde (exporter / importer)',
            has(b, '#st-bk-exp') and has(b, '#st-bk-file'))
    r.check('liens tuto et confidentialite',
            has(b, '#settings-view a[href^="tuto.html"]') and
            has(b, '#settings-view a[href^="confidentialite.html"]'))
    r.check('choix de langue (2 boutons)', b.ev(
        "document.querySelectorAll('[data-setlang]').length") == 2)
    b.shot('ordi-02-parametres')

    print('[Planning : emploi du temps .ics]')
    click(b, '#nav-plan')
    b.wait(0.7)
    r.check('premier lancement : liste ou planning ?', b.ev(
        "Array.from(document.querySelectorAll('#plan-view [data-act=\"mode\"]'))"
        ".map(function(e){return e.getAttribute('data-v');}).join()") == 'list,plan')
    click(b, '#plan-view [data-act="mode"][data-v="plan"]')
    b.wait(0.5)
    r.check('ecran de depart', has(b, '#plan-view .pl-sc-start'))
    r.check('bouton Tuto', has(b, '#plan-view a[href^="tuto.html"]'))
    b.ev("(function(txt){var inp=document.querySelector("
         "'#plan-view input[data-in=\"file\"]');var dt=new DataTransfer();"
         "dt.items.add(new File([txt],'edt.ics',{type:'text/calendar'}));"
         "inp.files=dt.files;inp.dispatchEvent(new Event('change',"
         "{bubbles:true}));return true;})(%s)" % J(ICS))
    r.check('emploi du temps lu -> verification',
            b.until("!!document.querySelector('#plan-view .pl-sc-review')", 10))
    r.check('3 cours trouves, dans la grille', b.until(
        "document.querySelectorAll('#plan-view .gr-b').length===3", 8),
        b.ev("document.querySelectorAll('#plan-view .gr-b').length"))
    b.shot('ordi-03-verification')
    click(b, '#plan-view [data-act="saveReview"]')
    b.wait(0.6)
    r.check('ecran du rythme', has(b, '#plan-view .pl-sc-rhythm'))
    b.ev("""(function(){
      function set(k, v){ var e=document.querySelector('#plan-view [data-cfg="'+k+'"]');
        e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));
        e.dispatchEvent(new Event('change',{bubbles:true})); }
      set('wake','07:00'); set('sleep','00:30'); return true; })()""")
    click(b, '#plan-view [data-act="generate"]')
    b.wait(1.0)
    r.check('semaine creee (tableau)', has(b, '#plan-view .pl-sc-board'))
    p = plan(b)
    r.check('format 2 date (updated)', p and p.get('version') == 2 and
            isinstance(p.get('updated'), (int, float)))
    r.check('3 cours enregistres', len((p.get('timetable') or {})
                                       .get('classes', [])) == 3)
    r.check('coucher 00:30 garde', p['config']['sleep'] == '00:30')
    late = [s for d in p['routine'] for s in d
            if s.get('type') == 'sleep' and s['start'] >= 1440]
    r.check('coucher apres minuit en fin de journee', len(late) == 7,
            '%d jours' % len(late))
    r.check('journee affiche 00:30', '00:30' in ptext())
    r.check('bouton « Rappels »', has(b, '#plan-view [data-act="remind"]'))
    b.wait(0.8)
    b.shot('ordi-04-journee')

    print('[Planning : vues, coches, fenetres, taches]')
    click(b, '#plan-view [data-act="view"][data-v="week"]')
    b.wait(0.6)
    r.check('vue Semaine', has(b, '#plan-view .pl-week'))
    b.shot('ordi-05-semaine')
    click(b, '#plan-view [data-act="view"][data-v="month"]')
    b.wait(0.6)
    r.check('vue Mois', has(b, '#plan-view .pl-month'))
    b.shot('ordi-06-mois')
    click(b, '#plan-view [data-act="view"][data-v="day"]')
    b.wait(0.6)
    # l'apres-midi, ce qui est passe est replie : on le deplie
    b.ev("(function(){var e=document.querySelector('#plan-view [data-act=\"past\"]');"
         "if(e) e.click();return true;})()")
    b.wait(0.4)
    ok = b.ev("(function(){var e=document.querySelector('#plan-view "
              "[data-act=\"tick\"]:not([disabled])');if(e) e.click();"
              "return !!e;})()")
    b.wait(0.4)
    done = plan(b).get('done') or {}
    r.check('coche enregistree', ok and TODAY in done, list(done.keys()))
    click(b, '#plan-view [data-act="slot"]')
    b.wait(0.5)
    r.check('fenetre du creneau ouverte', has(b, 'dialog[open]'))
    b.shot('ordi-07-creneau')
    b.key('Escape', 'Escape', 27)
    b.wait(0.5)
    r.check('Echap ferme la fenetre', not has(b, 'dialog[open]'))
    click(b, '#plan-view [data-act="quickMore"]')
    b.wait(0.5)
    r.check('fenetre nouvelle tache', has(b, 'dialog[open] input[name="title"]'))
    b.ev("(function(){var d=document.querySelector('dialog[open]');"
         "var t=d.querySelector('input[name=\"title\"]');t.value='Maths <b>x</b>';"
         "t.dispatchEvent(new Event('input',{bubbles:true}));"
         "d.querySelector('button[type=\"submit\"][value=\"ok\"]').click();"
         "return true;})()")
    b.wait(0.6)
    ag = plan(b).get('agenda') or {}
    titles = [x['title'] for v in ag.values() for x in v]
    r.check('tache enregistree', 'Maths <b>x</b>' in titles, titles)
    r.check('tache affichee en texte (balises non interpretees)',
            'Maths <b>x</b>' in ptext())
    b.shot('ordi-08-tache')

    print('[Accueil apres planning]')
    b.ev("setView('home');true")
    b.wait(0.5)
    home = b.ev("""(function(){
      var n=document.querySelector('#home-view .hm-now .hm-now-t');
      var s=document.querySelector('#home-view .home-feat .home-sub');
      return {now: n ? n.textContent : '', sub: s ? s.textContent : ''};
    })()""")
    # v1.6.0 : la carte « maintenant » (creneau en cours ou prochain)
    # remplace la tuile Planifier tant que la journee n'est pas finie
    r.check('Planifier : creneau en cours, prochain ou journee terminee',
            bool(home['now']) or home['sub'].startswith('Prochain') or
            home['sub'].startswith('Journée'), home)

    print('[Pomodoro, rangs, methodes, suivi]')
    b.ev("setView('pomo');true")
    b.wait(0.5)
    r.check('halo de l\'anneau', b.ev(
        "document.querySelectorAll('#pomo-view .pomo-ring-glow').length") == 2)
    r.check('statistiques du Pomodoro', has(b, '#pomo-view .ps-card'))
    t0 = b.ev("document.getElementById('pt').textContent")
    click(b, '#pomo-view .pomo-go')
    b.wait(2.6)
    t1 = b.ev("document.getElementById('pt').textContent")
    r.check('minuteur qui avance', t0 != t1, '%s -> %s' % (t0, t1))
    click(b, '#pomo-view .pomo-go')
    click(b, '#p-cfg-btn')
    b.wait(0.4)
    r.check('reglages : notifications, bruit et ambiance',
            has(b, '#ps-nt') and has(b, '#ps-sn') and has(b, '#ps-amb'))
    b.ev("(function(){var d=document.querySelector('dialog[open]');"
         "if(d) d.close(); return true;})()")
    click(b, '#rk-chip')
    b.wait(0.6)
    r.check('page des rangs', vis(b, '#ranks-view'))
    b.ev("setView('meth');true")
    b.wait(0.4)
    click(b, '#meth-view .mi-head')
    b.wait(0.3)
    r.check('fiche methode qui s\'ouvre', has(b, '#meth-view .mi.open'))
    click(b, '#tabbar [data-go="habit"]')
    b.wait(0.5)
    r.check('Suivi visible', vis(b, '#habit-view'))

    print('[Mode Performance]')
    b.ev("setView('settings');true")
    b.wait(0.3)
    click(b, '#st-perf-btn')
    b.wait(0.3)
    r.check('Mode Performance actif', b.ev(
        "document.documentElement.classList.contains('perf-mode')"))
    click(b, '#nav-plan')
    b.wait(0.6)
    r.check('planning en Mode Performance', has(b, '#plan-view .pl-sc-board'))
    b.ev("setView('settings');true")
    click(b, '#st-perf-btn')
    b.wait(0.2)

    print('[Fenetre Discord jamais affichee]')
    b.ev("localStorage.setItem('justdo-visits', JSON.stringify("
         "{count:5,last:'2026-12-01'}));true")
    b.reload()
    b.wait(5.0)
    r.check('pas de fenetre "Rejoins-nous"', not has(b, '#maj-ov'))
    r.check('rien marque comme vu', not b.ev(
        "localStorage.getItem('justdo-discord-seen')"))

    print('[Anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');true")
    b.reload()
    b.wait(1.2)
    click(b, '#nav-plan')
    b.wait(0.6)
    tx = ptext()
    r.check('planning en anglais', 'Today' in tx or 'Week' in tx or
            'Day' in tx, tx[:100].replace('\n', ' | '))
    b.shot('ordi-09-planning-en')

    print('[Pages tuto et confidentialite]')
    b.goto(BASE + 'tuto.html?lang=fr')
    b.wait(1.0)
    r.check('tuto charge', len(b.ev("document.body.innerText")) > 200)
    b.shot('ordi-10-tuto')
    b.goto(BASE + 'confidentialite.html?lang=fr')
    b.wait(0.5)
    ctx = b.ev("document.body.innerText")
    r.check('confidentialite : pas de GoatCounter',
            'GoatCounter' not in ctx and 'mesure d\'audience' in ctx)
    r.check('confidentialite : suppression du compte expliquee',
            'Supprimer mon compte' in ctx)
    r.check('confidentialite : aucune adresse e-mail ni lien de contact',
            not re.search(r'[\w.+-]+@[\w-]+\.[\w.]+', ctx) and not b.ev(
                "!!document.querySelector('a[href^=\"mailto:\"], "
                "a[href*=\"/issues\"]')"))
    b.shot('ordi-11-confidentialite')
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
