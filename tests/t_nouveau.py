# Nouvel utilisateur (choix de la langue, pas de pop-up), puis ancien
# utilisateur qui n'a jamais vu la pop-up, puis pop-up en anglais.
import re
import sys
from cdp import Browser, Report
from outils import URL, VERSION, annonces, lire, block_supabase

b = Browser(1280, 900)
r = Report()
# titre anglais des nouveautes de la derniere version (maj.js)
EN_TITLE = re.search(r"en: \{\s*title: '([^']+)'", lire('maj.js')).group(1)
try:
    block_supabase(b)
    print('[Nouvel utilisateur]')
    b.goto(URL)
    r.check('ecran de choix de langue', b.ev(
        "!document.getElementById('lang-screen').classList.contains('hidden')"))
    b.ev("document.querySelector('#lang-screen [data-lang=\"fr\"]').click();true")
    b.wait(1.0)
    r.check('appli ouverte en francais',
            b.ev("localStorage.getItem('justdo-lang')") == 'fr')
    r.check('pas de pop-up pour un nouvel utilisateur',
            not b.ev("!!document.getElementById('maj-ov')"))
    r.check('version marquee vue en silence',
            b.ev("localStorage.getItem('justdo-seen-version')") == VERSION)

    print('[Ancien utilisateur, pop-up jamais vue]')
    b.ev("localStorage.setItem('justdo-depart',JSON.stringify({done:true,goal:null,old:true}));"
         "localStorage.removeItem('justdo-seen-version');true")
    b.reload()
    b.wait(1.2)
    secs = b.ev("Array.from(document.querySelectorAll('.maj-sec .maj-v'))"
                ".map(e=>e.textContent)")
    r.check('les 3 dernieres versions annoncees', secs == annonces('1.0.3'),
            secs)
    txt = b.ev("(document.getElementById('maj-ov')||{}).innerText||''")
    r.check('aucune mention de Discord', 'discord' not in txt.lower())
    b.wait(0.6)
    b.shot('nouveau-1-popup')

    print('[Pop-up en anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');"
         "localStorage.setItem('justdo-seen-version','1.3.0');true")
    b.reload()
    b.wait(1.2)
    txt = b.ev("(document.getElementById('maj-ov')||{}).innerText||''")
    r.check('pop-up en anglais', EN_TITLE in txt, EN_TITLE)
    r.check('aucune mention de Discord (EN)', 'discord' not in txt.lower())
    b.wait(0.6)
    b.shot('nouveau-2-popup-en')
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
