# @reseau @version-1.3.0 @apres-publication
# Le vrai site publie, apres une publication. PC = quelqu'un qui utilisait la
# 1.3.0 (planning fait avec le vrai code de la 1.3.0), telephone = profil
# neuf. Aucune connexion a un compte.
import json
import sys
from cdp import Browser, Report
from outils import (LIVE_URL, OLD_URL, J, VERSION, CACHE_NAME, annonces,
                    block_supabase, fill, DEPART_FAIT, FETE_VUE)

r = Report()
COL = "#pl-deck-stage .pl-day-col[data-pos=\"0\"]"
LIVE = LIVE_URL.rsplit('/', 1)[0] + '/'

b = Browser(1280, 900)
try:
    block_supabase(b)
    # planning cree avec la vraie v1.3.0 (copie locale)
    b.goto(OLD_URL)
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','1.3.0');true")
    b.reload()
    b.wait(0.8)
    b.ev("document.getElementById('nav-plan').click();true")
    b.wait(0.6)
    b.ev("""(function(){
      function set(id, v){ var e=document.getElementById(id); e.value=v;
        e.dispatchEvent(new Event('input',{bubbles:true}));
        e.dispatchEvent(new Event('change',{bubbles:true})); }
      set('pl-wake','07:00'); set('pl-sleep','00:30'); return true; })()""")
    b.ev("document.getElementById('pl-generate-btn').click();true")
    b.wait(0.9)
    b.ev("document.querySelectorAll(%s+' [data-edit]')[1].click();true" % J(COL))
    b.wait(0.4)
    b.ev("(function(){var t=document.getElementById('pl-m-title');"
         "t.value='Révision SVT';t.dispatchEvent(new Event('input',"
         "{bubbles:true}));document.getElementById('pl-m-save').click();"
         "return true;})()")
    b.wait(0.5)
    raw = b.ev("localStorage.getItem('justdo-discipline-plan')")
    old = json.loads(raw)
    b.errors = []

    print('[PC : site en ligne, ancien utilisateur de la v1.3.0]')
    b.goto(LIVE_URL)
    b.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','1.3.0');"
         "localStorage.setItem('justdo-discipline-plan', %s);%strue"
         % (J(raw), DEPART_FAIT + FETE_VUE))
    b.reload()
    b.wait(1.5)
    r.check('PC : version v%s en ligne' % VERSION, 'v' + VERSION in (b.ev(
        "(document.querySelector('.ver')||{}).textContent||''") or ''))
    r.check('PC : pop-up des nouveautes depuis la 1.3.0', b.until(
        "!!document.getElementById('maj-ov')", 6) and b.ev(
        "Array.from(document.querySelectorAll('.maj-sec .maj-v'))"
        ".map(e=>e.textContent)") == annonces('1.3.0'))
    r.check('PC : pas de Discord dans la pop-up', 'discord' not in (b.ev(
        "(document.getElementById('maj-ov')||{}).innerText||''") or '').lower())
    b.ev("var o=document.getElementById('maj-ok'); if(o) o.click(); true")
    b.wait(0.6)
    new = json.loads(b.ev("localStorage.getItem('justdo-discipline-plan')"))
    r.check('PC : planning converti (format 2, date d\'origine gardee)',
            new.get('version') == 2 and new.get('updated') == old.get('ts'))
    tiles = b.ev("Array.from(document.querySelectorAll('#home-view "
                 ".home-app')).map(e=>e.dataset.home)") or []
    # 1.6.0 : la carte « maintenant » remplace la tuile Planifier
    now = b.ev("!!document.querySelector('#home-view .hm-now')")
    r.check('PC : Accueil sans Discord', ('plan' in tiles or now) and
            'discord' not in tiles, tiles)
    b.ev("document.getElementById('nav-plan').click();true")
    b.wait(1.0)
    # l'apres-midi, ce qui est passe est replie : on le deplie
    b.ev("(function(){var e=document.querySelector('#plan-view [data-act=\"past\"]');"
         "if(e) e.click();return true;})()")
    b.wait(0.4)
    tx = b.ev("document.getElementById('plan-view').innerText")
    r.check('PC : planning repris tel quel (Révision SVT, coucher 00:30)',
            b.ev("!!document.querySelector('#plan-view .pl-sc-board')") and
            'Révision SVT' in tx and '00:30' in tx)
    r.check('PC : bouton « Rappels » et bandeau pour les activer', b.ev(
        "!!document.querySelector('#plan-view [data-act=\"remind\"]') && "
        "!!document.querySelector('#plan-view .pl-rem-ban [data-act=\"remOn\"]')"))
    r.check('PC : bloc « Contrôles et examens »', b.ev(
        "!!document.querySelector('#plan-view .pl-exbar [data-act=\"exAdd\"]')"))
    b.wait(0.6)
    b.shot('en-ligne-1-pc-planning')
    # un tableau perso « En nombre », cree avec une idee, puis deux scores
    b.ev("document.getElementById('trk-add').click();true")
    b.wait(0.4)
    b.ev("document.querySelector('#cfg-body [data-idea=\"1\"]').click();true")
    b.wait(0.2)
    b.ev("document.querySelector('#cfg-body [data-act=\"save\"]').click();true")
    b.wait(0.8)
    for v in ('31', '36'):
        b.ev("document.getElementById('fab').click();true")
        b.wait(0.4)
        b.ev("(function(){var i=document.getElementById('e-num');i.value='%s';"
             "i.dispatchEvent(new Event('input',{bubbles:true}));"
             "document.getElementById('e-save').click();return true;})()" % v)
        b.wait(0.6)
    r.check('PC : tableau perso « Code de la route », deux scores et la courbe',
            b.ev("document.getElementById('page-title').textContent") ==
            'Code de la route' and
            b.ev("document.querySelectorAll('#curve .cv-pt').length") == 2 and
            '36/40' in b.ev("document.getElementById('stats').textContent"),
            b.ev("document.getElementById('stats').textContent"))
    b.shot('en-ligne-3-pc-tableau')
    b.ev("setView('meth');true")
    b.wait(0.5)
    r.check('PC : methodes de Philosophie', b.ev(
        "!!document.querySelector('#meth-view [data-sub=\"philo\"]')"))
    b.ev("setView('pomo');true")
    b.wait(0.5)
    r.check('PC : Pomodoro affiche', b.ev(
        "document.querySelectorAll('#pomo-view .pomo-ring-glow').length") == 2)
    # 1.14.0 : ou l'on en est avant la pause longue, le creneau du planning
    r.check('PC : « Pomodoro 1 sur 4 »', 'Pomodoro 1 sur 4' in (b.ev(
        "(document.querySelector('#pomo-view .pomo-round')||{}).innerText||''") or ''))
    # 1.11.0 : comptes a rebours, succes, ambiances, raccourcis de l'icone
    b.ev("setView('home');true")
    b.wait(0.6)
    r.check('PC : accueil : « J\'ai un contrôle » et « + Compte à rebours »', b.ev(
        "document.querySelectorAll('#hm-cd-slot button').length") == 2)
    b.ev("goTab('prog');true")
    b.wait(0.6)
    r.check('PC : Progres : les 21 succes', '/21' in b.ev(
        "(document.querySelector('#pg-succes .sc-n')||{}).textContent||''"))
    sons = b.ev("""(async function(){var o=[];
      for (const k of ['pluie','vagues','riviere','foret','feu','cafe']){
        var x=await fetch('sons/'+k+'.mp3',{method:'HEAD',cache:'no-store'});
        o.push(x.status+' '+x.headers.get('content-type'));}
      return o;})()""")
    r.check('PC : les 6 sons d\'ambiance sont en ligne', len(sons) == 6 and all(
        x.startswith('200 audio/') for x in sons), sons)
    r.check('PC : les 4 raccourcis de l\'icone', b.ev(
        "(async function(){var m=await (await fetch('manifest.json',"
        "{cache:'no-store'})).json();return (m.shortcuts||[]).length;})()") == 4)
    # 1.12.0 : cartes de revision, de la liste collee a la reponse gardee
    b.ev("document.querySelector('#focus-sw [data-fs=\"cartes\"]').click();true")
    r.check('PC : Focus > Cartes, vide', b.until(
        "!!document.querySelector('#cartes-view .fc-start')", 8))
    b.ev("document.querySelector('#cartes-view [data-a=\"import\"]').click();true")
    b.wait(0.4)
    fill(b, '.fc-imp [name="nom"]', 'Capitales')
    fill(b, '.fc-imp [name="txt"]', 'Japon ; Tokyo\nItalie ; Rome')
    b.wait(0.6)
    b.ev("document.querySelector('dialog.fc-imp form').requestSubmit();true")
    r.check('PC : une liste collee devient un paquet de 2 cartes', b.until(
        "/Capitales/.test((document.querySelector('#cartes-view .fc-deck')||{}).innerText||'')", 8))
    b.ev("document.querySelector('#cartes-view .fc-top [data-a=\"rev\"]').click();true")
    b.wait(0.6)
    b.key(' ', 'Space', 32)
    b.wait(0.5)
    b.shot('en-ligne-4-pc-cartes')
    b.key('3', 'Digit3', 51)
    b.wait(0.8)
    b.ev("document.querySelectorAll('dialog[open]').forEach(function(d){d.close();});true")
    b.reload()
    b.wait(1.0)
    n = b.ev("(async()=>{var e=await JustDoCartes.lire();return [e.decks.size,e.cards.size,"
             "[...e.cards.values()].filter(c=>c.reps>0).length];})()")
    r.check('PC : une carte notee, gardee apres rechargement', n == [1, 2, 1], n)
    # 1.13.0 : un seul bouton pour l'image, le PDF et le .ics ; ici un faux
    # calendrier, lu sur place et jamais enregistre
    b.ev("setView('plan');true")
    b.wait(0.6)
    b.ev("var m=document.querySelector('#plan-view [data-act=\"rhythm\"]');if(m) m.click();true")
    b.wait(0.6)
    b.ev("(function(){var e=document.querySelector('#plan-view input[data-in=\"file\"]');"
         "if(!e) return false;var dt=new DataTransfer();dt.items.add(new File(['BEGIN:VCALENDAR\\r\\n"
         "BEGIN:VEVENT\\r\\nUID:1\\r\\nDTSTART:20270104T083000\\r\\nDTEND:20270104T092500\\r\\n"
         "RRULE:FREQ=WEEKLY\\r\\nSUMMARY:ALLEMAND LV2\\r\\nEND:VEVENT\\r\\nEND:VCALENDAR\\r\\n'],"
         "'e.ics'));e.files=dt.files;e.dispatchEvent(new Event('change',{bubbles:true}));return true;})()")
    r.check('PC : import d\'un emploi du temps par le bouton unique', b.until(
        "document.querySelectorAll('#plan-view .gr-b').length===1", 10))
    # 1.14.0 : la semaine en grille (l'import est annule avant)
    b.ev("var a=document.querySelector('#plan-view [data-act=\"cancelReview\"]');if(a) a.click();true")
    b.wait(0.4)
    b.ev("setView('home');setView('plan');true")
    b.wait(0.5)
    b.ev("var w=document.querySelector('#plan-view [data-act=\"view\"][data-v=\"week\"]');if(w) w.click();true")
    b.wait(0.6)
    r.check('PC : la semaine en grille', b.ev(
        "document.querySelectorAll('#plan-view .pl-wcol').length===7 && "
        "document.querySelectorAll('#plan-view .pl-wev').length>7"))
    b.shot('en-ligne-5-pc-semaine')
    b.ev("setView('settings');true")
    b.wait(0.4)
    r.check('PC : Parametres sans Discord, avec Sauvegarde', b.ev(
        "!document.getElementById('st-discord') && "
        "!!document.getElementById('st-bk-exp')"))
    b.ev("setView('board');true")
    b.wait(0.6)
    b.ev("(function(){var e=document.querySelector('#board-view [data-tab=\"friends\"]');"
         "if(e) e.click();return true;})()")
    b.wait(0.6)
    r.check('PC : classement entre amis (onglet Amis, sans compte)', b.ev(
        "!!document.querySelector('#board-view .lb-tab.on[data-tab=\"friends\"]') && "
        "!!document.querySelector('#board-view [data-lb=\"acc\"]')"))
    r.check('PC : l\'objectif entre amis, en exemple', b.ev(
        "!!document.querySelector('#board-view .am-demo')"))
    b.ev("(function(){var e=document.querySelector('#board-view [data-tab=\"all\"]');"
         "if(e) e.click();return true;})()")
    b.ev("document.getElementById('acc-chip').click();true")
    b.wait(0.4)
    b.ev("var m=document.querySelector('#acc-dlg [data-amode=\"login\"]');"
         "if(m) m.click();true")
    b.wait(0.3)
    r.check('PC : « Mot de passe oublie ? » dans Compte', b.ev(
        "!!document.getElementById('acc-forgot')"))
    b.ev("var d=document.getElementById('acc-dlg');if(d&&d.open) d.close();"
         "true")
    b.wait(3.0)
    keys = b.ev("caches.keys()") or []
    r.check('PC : cache hors ligne ' + CACHE_NAME, CACHE_NAME in keys, keys)
    # chaque fichier mis en cache est bien publie
    manque = b.ev("""(async function(){
      var c=await caches.open(%s), l=await c.keys(), m=[];
      for (var i=0;i<l.length;i++){
        var x=await fetch(l[i].url,{method:'HEAD',cache:'no-store'});
        if(!x.ok) m.push(l[i].url);}
      return [l.length].concat(m);})()""" % J(CACHE_NAME))
    r.check('PC : fichiers du cache tous en ligne', manque and manque[0] > 20 and
            len(manque) == 1, manque)
    # le service worker publie sait afficher les rappels du planning
    r.check('PC : service worker a jour (rappels du planning)', b.ev(
        "(async function(){var t=await (await fetch('sw.js',{cache:'no-store'}))"
        ".text();return t.indexOf(%s)>0 && t.indexOf('planlog')>0;})()"
        % J(CACHE_NAME)))
    b.goto(LIVE + 'confidentialite.html?lang=fr')
    b.wait(0.5)
    ct = b.ev("document.body.innerText")
    r.check('PC : confidentialite a jour (suppression du compte, classement, '
            'rappels)', 'Supprimer mon compte' in ct and
            'Classement (facultatif)' in ct and 'Rappels (facultatifs)' in ct)
    r.check('PC : confidentialite : planning des rappels, vacances, sonneries',
            '14 prochains jours' in ct and 'Vacances scolaires' in ct and
            'Sonneries' in ct)
    r.check('PC : confidentialite : objectif de la semaine entre amis',
            'Objectif de la semaine' in ct)
    r.check('PC : confidentialite : cartes de revision',
            'le texte de tes cartes' in ct and 'Une carte supprimée' in ct)
    b.goto(LIVE + 'pub.html')
    b.wait(1.0)
    pub = b.ev("document.documentElement.outerHTML")
    r.check('PC : page pub avec ton adresse',
            'metalknight00.github.io/just-do' in pub and
            'road-to-x' not in pub.lower() and 'roadto_x' not in pub.lower())
    res = b.ev("performance.getEntriesByType('resource').map(e=>e.name)") or []
    r.check('PC : aucune mesure d\'audience', not [u for u in res
            if 'goatcounter' in u or 'mesure.js' in u], res[:5])
    errs_pc = list(b.errors)
finally:
    b.close()

m = Browser(390, 844)
n = 1
try:
    block_supabase(m)
    print('[Telephone : site en ligne, nouveau planning]')
    m.mobile(390, 844)
    m.goto(LIVE_URL)
    m.ev("localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','9.9.9');true")
    m.reload()
    r.check('Tel : premier lancement guide (simple ou complet)', m.until(
        "!!document.querySelector('#dp-ov .mn-choix')", 12))
    m.ev("localStorage.setItem('justdo-depart',JSON.stringify({done:true,"
         "goal:null}));" + DEPART_FAIT + "true")
    m.reload()
    m.wait(1.5)
    tabs = m.ev("[...document.querySelectorAll('#tabbar button[data-go]')]"
                ".map(x=>x.dataset.go)")
    r.check('Tel : 4 onglets en bas', tabs == ['home', 'habit', 'pomo', 'prog'],
            tabs)
    m.ev("document.getElementById('nav-plan').click();true")
    m.wait(0.8)
    r.check('Tel : liste ou planning, au choix', m.ev(
        "document.querySelectorAll('#plan-view [data-act=\"mode\"]').length") == 2)
    m.ev("document.querySelector('#plan-view [data-act=\"mode\"][data-v=\"list\"]')"
         ".click();true")
    m.wait(0.5)
    m.ev("(function(){var f=document.querySelector('#plan-view .pl-quick');"
         "f.elements.q.value='Essai de la liste';f.requestSubmit();return true;})()")
    m.wait(0.4)
    r.check('Tel : une tache ajoutee a la liste', 'Essai de la liste' in m.ev(
        "document.getElementById('plan-view').innerText"))
    m.ev("document.querySelector('#plan-view [data-act=\"mode\"][data-v=\"plan\"]')"
         ".click();true")
    m.wait(0.5)
    r.check('Tel : ecran de depart du planning', m.ev(
        "!!document.querySelector('#plan-view .pl-sc-start')"))
    m.ev("document.querySelector('#plan-view [data-act=\"noclass\"]')"
         ".click();true")
    m.wait(0.6)
    m.ev("document.querySelector('#plan-view [data-act=\"generate\"]')"
         ".click();true")
    m.wait(1.0)
    r.check('Tel : semaine creee', m.ev(
        "!!document.querySelector('#plan-view .pl-sc-board')"))
    tb = m.ev("(function(){var t=document.querySelector('.topbar')"
              ".getBoundingClientRect();return {h:Math.round(t.height),"
              "sw:document.documentElement.scrollWidth,iw:innerWidth};})()")
    r.check('Tel : barre du haut sur une ligne, pas de debordement',
            tb['h'] < 72 and tb['sw'] <= tb['iw'], tb)
    m.wait(0.6)
    m.shot('en-ligne-2-telephone')
    m.ev("document.querySelector('#tabbar button[data-go=\"habit\"]').click();true")
    m.wait(0.7)
    r.check('Tel : les tableaux en haut du Suivi, avec « + »', m.ev(
        "Array.from(document.querySelectorAll('#trk-sw .ts-b'))"
        ".map(function(e){return e.dataset.v;})") == ['sleep', 'gym', 'prod', '+'])
    m.errors = errs_pc + m.errors
    n = r.end(m)
finally:
    m.close()
sys.exit(1 if n else 0)
