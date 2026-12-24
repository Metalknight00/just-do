# @version-1.3.0
# Un planning cree avec la vraie version 1.3.0 (coche, plage renommee, plage
# retiree pour un jour) puis ouvert par la version actuelle : tout est repris.
# Le lanceur (run.py) sert la 1.3.0 a part, tiree de l'historique git.
import datetime
import json
import sys
from cdp import Browser, Report
from outils import URL, OLD_URL, J, block_supabase

b = Browser(1280, 900)
r = Report()
TODAY = datetime.date.today().isoformat()
DOW = datetime.date.today().weekday()
COL = "#pl-deck-stage .pl-day-col[data-pos=\"0\"]"
try:
    block_supabase(b)
    print('[v1.3.0 : creation du planning]')
    b.goto(OLD_URL)
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','1.3.0');true")
    b.reload()
    b.wait(0.8)
    r.check('v1.3.0 chargee', 'v1.3.0' in b.ev(
        "(document.querySelector('.ver')||{}).textContent||''"))
    b.ev("document.getElementById('nav-plan').click();true")
    b.wait(0.6)
    b.ev("""(function(){
      function set(id, v){ var e=document.getElementById(id); e.value=v;
        e.dispatchEvent(new Event('input',{bubbles:true}));
        e.dispatchEvent(new Event('change',{bubbles:true})); }
      set('pl-wake','07:00'); set('pl-sleep','00:30'); return true; })()""")
    b.ev("document.getElementById('pl-generate-btn').click();true")
    b.wait(0.9)
    # 1. renommer une plage proposee (chaque semaine)
    ids = b.ev("Array.from(document.querySelectorAll(%s+' [data-edit]'))"
               ".map(e=>e.getAttribute('data-edit'))" % J(COL))
    b.ev("document.querySelectorAll(%s+' [data-edit]')[1].click();true" % J(COL))
    b.wait(0.4)
    b.ev("(function(){var t=document.getElementById('pl-m-title');"
         "t.value='Révision SVT';t.dispatchEvent(new Event('input',"
         "{bubbles:true}));document.getElementById('pl-m-save').click();"
         "return true;})()")
    b.wait(0.5)
    # 2. retirer une autre plage pour aujourd'hui seulement
    b.ev("document.querySelectorAll(%s+' [data-edit]')[3].click();true" % J(COL))
    b.wait(0.4)
    removed = ids[3]
    b.ev("document.getElementById('pl-m-del-toggle').click();true")
    b.wait(0.2)
    b.ev("document.getElementById('pl-m-del-day').click();true")
    b.wait(0.5)
    # 3. cocher une plage
    b.ev("(function(){var e=document.querySelector(%s+' [data-check]:not("
         "[disabled])');if(e) e.click();return !!e;})()" % J(COL))
    b.wait(0.4)
    old_raw = b.ev("localStorage.getItem('justdo-discipline-plan')")
    old = json.loads(old_raw)
    old_err = list(b.errors)
    sched = old['schedule']
    r.check('plage renommee (v1.3.0)', any(s.get('title') == 'Révision SVT'
                                          for s in sched[DOW]))
    r.check('plage retiree pour aujourd\'hui (v1.3.0)',
            removed in (old.get('skips', {}).get(TODAY) or []),
            old.get('skips'))
    r.check('coche (v1.3.0)', bool(old.get('done', {}).get(TODAY)))
    b.shot('ancien-1-v130')

    print('[Version actuelle : ouverture du meme planning]')
    b.goto(URL)
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','9.9.9');"
         "localStorage.setItem('justdo-discipline-plan', %s);true" % J(old_raw))
    b.reload()
    b.wait(1.0)
    new = json.loads(b.ev("localStorage.getItem('justdo-discipline-plan')"))
    r.check('converti au format 2 des le chargement', new.get('version') == 2)
    r.check('date = derniere vraie modification (pas la conversion)',
            new.get('updated') == old.get('ts'),
            '%s / ts %s' % (new.get('updated'), old.get('ts')))
    n_old = [len([s for s in d if s.get('type') != 'school' and not s.get('once')])
             for d in sched]
    n_new = [len(d) for d in (new.get('routine') or [])]
    r.check('toutes les plages reprises (7 jours)', n_old == n_new,
            '%s / %s' % (n_old, n_new))
    # en semaine, la 2e plage de la 1.3.0 est un creneau de cours : il est
    # repris dans l'emploi du temps
    cours = [c for c in (new.get('timetable') or {}).get('classes', [])
             if c['day'] == DOW]
    r.check('plage renommee conservee', any(
        s.get('title') == 'Révision SVT' for s in new['routine'][DOW]) or any(
        c.get('subject') == 'Révision SVT' for c in cours),
        [s['title'] for s in new['routine'][DOW]] + [c['subject'] for c in cours])
    r.check('plage retiree aujourd\'hui conservee', removed in (
        (new.get('overrides', {}).get(TODAY) or {}).get('skip') or []))
    r.check('coche conservee', bool(new.get('done', {}).get(TODAY)))
    r.check('reglages conserves', new['config']['wake'] == '07:00' and
            new['config']['sleep'] == '00:30')

    b.ev("document.getElementById('nav-plan').click();true")
    b.wait(1.0)
    r.check('journee affichee directement (pas l\'ecran de depart)',
            b.ev("!!document.querySelector('#plan-view .pl-sc-board')"))
    # l'apres-midi, ce qui est passe est replie : on le deplie
    b.ev("(function(){var e=document.querySelector('#plan-view [data-act=\"past\"]');"
         "if(e) e.click();return true;})()")
    b.wait(0.4)
    tx = b.ev("document.getElementById('plan-view').innerText")
    r.check('"Révision SVT" visible', 'Révision SVT' in tx)
    r.check('coucher 00:30 visible', '00:30' in tx)
    r.check('plage retiree absente aujourd\'hui', not b.ev(
        "!!document.querySelector('#plan-view [data-act=\"slot\"]"
        "[data-id=\"%s\"]')" % removed))
    b.wait(0.6)
    b.shot('ancien-2-repris')
    r.check('v1.3.0 sans erreur', not old_err, old_err[:3])
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
