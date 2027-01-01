# @reseau
# Import de l'emploi du temps : PDF, capture d'ecran et .ics, par n'importe
# quel bouton. Une page qui imite l'impression de Pronote (deux heures par
# trait, titres en gras, case partagee entre semaines A et B) est dessinee
# avec des noms inventes, puis imprimee en PDF et photographiee. Internet
# sert a telecharger PDF.js et Tesseract.js (jsDelivr), jamais a envoyer.
import base64
import sys
from cdp import Browser, Report
from outils import (AVANCE, DEPART_FAIT, FETE_VUE, J, URL,
                    block_supabase, click, has, horloge_le, regle)

b = Browser(1280, 900)
r = Report()

# heures ecrites sur chaque trait : (fin au-dessus, debut en dessous)
TRAITS = [(None, '08h30'), ('09h25', '09h30'), ('10h25', '10h40'),
          ('11h35', '11h40'), (None, '12h35'), (None, '13h50'),
          ('14h45', '14h50'), ('15h45', '16h00'), ('16h55', '17h00'),
          ('17h55', None)]
Y = [64, 127, 192, 257, 322, 451, 515, 580, 644, 709]
G = '#f1f1f1'
# jour, premier trait, dernier trait, matiere, prof, groupe, salle, couleur, semaine
CASES = [
    (0, 0, 2, 'MATHEMATIQUES', 'MARTEL N.', '[TMATHS1]', '55', '#86bcd0', ''),
    (0, 2, 4, 'PHILOSOPHIE', 'BRISSAC C.', '', '61 EXT', '#e8c9a0', ''),
    (0, 5, 6, 'HISTOIRE-GEOGRAPHIE', 'VALMONT A.', '', '02', '#b8bd92', ''),
    (1, 0, 1, 'HISTOIRE-GEOGRAPHIE', 'VALMONT A.', '', '03', '#b8bd92', ''),
    (1, 1, 2, 'ALLEMAND LV2', 'KELLER B.', '[TALL 5-9]', '22', '#d9a9c4', ''),
    (1, 2, 3, 'NUMERIQUE SC.INFORM.', 'DELORME S.', '[TNSINF1]', '51', '#a8d5a2', ''),
    (1, 5, 7, 'MATHEMATIQUES', 'MARTEL N.', '[TMATHS1]', '51', '#86bcd0', ''),
    (1, 8, 9, 'MATHS EXPERTES', 'GARNIER G.', '[MATHSEX]', '43', G, ''),
    (2, 1, 2, 'PHILOSOPHIE', 'BRISSAC C.', '', '121 EXT', '#e8c9a0', ''),
    (2, 2, 3, 'ENSEIGN.SCIENTIFIQUE', 'MOREL L.', '', '106 PC', '#9fd0c8', ''),
    (2, 8, 9, 'ANGLAIS LV1', 'WINTER M.', '[TAGL 5]', '19', '#f0b8a0', ''),
    (3, 2, 4, 'MATHEMATIQUES', 'MARTEL N.', '[TMATHS1]', '55', '#86bcd0', ''),
    (3, 5, 6, 'VIE DE CLASSE', 'BRISSAC C.', '', '22', G, 'A'),
    (3, 5, 6, 'ENS. MORAL & CIVIQUE', 'VALMONT A.', '', '05', '#96bebc', 'B'),
    (3, 6, 7, 'ANGLAIS LV1', 'WINTER M.', '[TAGL 5]', '17', '#f0b8a0', ''),
    (4, 0, 1, 'NUMERIQUE SC.INFORM.', 'DELORME S.', '[TNSINF1 1/2]',
     'INFO 34 EXT (PC=18)', '#a8d5a2', ''),
    (4, 2, 3, 'HISTOIRE-GEOGRAPHIE', 'VALMONT A.', '', '03', '#b8bd92', ''),
    (4, 5, 7, 'ED.PHYSIQUE & SPORT.', 'ROUSSEL J.', '[TEPS3]', '', '#dcd477', ''),
]
ATTENDU = sorted([
    '0 08:30-10:25 Mathématiques 55', '0 10:40-12:35 Philosophie 61 EXT',
    '0 13:50-14:45 Histoire-Géographie 02', '1 08:30-09:25 Histoire-Géographie 03',
    '1 09:30-10:25 Allemand LV2 22', '1 10:40-11:35 NSI 51',
    '1 13:50-15:45 Mathématiques 51', '1 17:00-17:55 Maths expertes 43',
    '2 09:30-10:25 Philosophie 121 EXT',
    '2 10:40-11:35 Enseignement scientifique 106 PC',
    '2 17:00-17:55 Anglais LV1 19', '3 10:40-12:35 Mathématiques 55',
    '3 13:50-14:45 Vie de classe 22 A', '3 13:50-14:45 EMC 05 B',
    '3 14:50-15:45 Anglais LV1 17', '4 08:30-09:25 NSI INFO 34 EXT',
    '4 10:40-11:35 Histoire-Géographie 03', '4 13:50-15:45 EPS'])


def page(cases, classe):
    x0, cw = 62, 168
    h = ['<div class="p"><i style="left:62px;top:8px;font-weight:bold">'
         'LYCEE DES ESSAIS - %s</i>' % classe]

    def txt(x, y, w, t, css=''):
        h.append('<i style="left:%dpx;top:%.1fpx;width:%dpx;%s">%s</i>' % (
            x, y - 6, w, css, t.replace('&', '&amp;')))
    for d, nom in enumerate(['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi']):
        txt(x0 + d * cw, 50, cw, nom)
        h.append('<b style="left:%dpx;top:42px;width:%dpx;height:%dpx"></b>'
                 % (x0 + d * cw, cw, Y[-1] - 41))
    for y, (fin, deb) in zip(Y, TRAITS):
        h.append('<b style="left:%dpx;top:%dpx;width:%dpx;height:0"></b>'
                 % (x0, y, cw * 5))
        if fin:
            txt(20, y - 7, 40, fin)
        if deb:
            txt(20, y + 6, 40, deb)
    for d, a, z, mat, prof, grp, salle, coul, sem in cases:
        w = cw / 2 if sem else cw
        x = x0 + d * cw + (w if sem == 'B' else 0)
        y, hh = Y[a], Y[z] - Y[a]
        h.append('<b style="left:%dpx;top:%dpx;width:%dpx;height:%dpx;background:%s;'
                 'border-color:#111"></b>' % (x, y, w, hh, coul))
        lignes = [l for l in (mat, prof, grp, salle) if l]
        pas = 12.4
        t0 = y + hh / 2 - pas * (len(lignes) - 1) / 2
        for i, l in enumerate(lignes):
            css = 'font-weight:bold;' if i == 0 else ''
            if sem:
                css += 'font-size:7px;' if i == 0 else 'font-size:9px;'
            txt(x, t0 + i * pas, w, l, css)
        if sem:
            h.append('<b style="left:%dpx;top:%dpx;width:10px;height:12px;'
                     'background:#fff;border-color:#111"></b>' % (x + w - 10, y + hh - 12))
            txt(x + w - 10, y + hh - 5, 11, sem)
    return ''.join(h) + '</div>'


def html(pages):
    return ('<!doctype html><meta charset="utf-8"><style>@page{size:940px 740px;margin:0}'
            'body{margin:0;background:#fff;-webkit-print-color-adjust:exact}'
            '.p{position:relative;width:940px;height:738px;overflow:hidden;'
            'page-break-after:always;font:10px Arial;color:#000}.p:last-child{'
            'page-break-after:auto}'
            '.p b{position:absolute;border:1px solid #888;box-sizing:content-box}'
            '.p i{position:absolute;text-align:center;font-style:normal;'
            'white-space:nowrap;line-height:12px}</style>' + ''.join(pages))


def imprime(doc):
    """-> (PDF, capture PNG a l'echelle 1.2) de la page"""
    b.goto('about:blank')
    b.ev("document.open();document.write(%s);document.close();true" % J(doc))
    b.wait(0.4)
    pdf = b.call('Page.printToPDF', {'printBackground': True, 'preferCSSPageSize': True})
    png = b.call('Page.captureScreenshot', {'format': 'png', 'captureBeyondViewport': True,
                 'clip': {'x': 0, 'y': 0, 'width': 940, 'height': 738, 'scale': 1.2}})
    return pdf['data'], png['data']


def b64(t):
    return base64.b64encode(t if isinstance(t, bytes) else t.encode()).decode()


def envoie(data, nom, typ='', entree='file'):
    b.ev("(function(){var s=atob(%s),u=new Uint8Array(s.length),i;"
         "for(i=0;i<s.length;i++)u[i]=s.charCodeAt(i);"
         "var e=document.querySelector('#plan-view input[data-in=\"%s\"]');"
         "var dt=new DataTransfer();dt.items.add(new File([u],%s,{type:%s}));"
         "e.files=dt.files;e.dispatchEvent(new Event('change',{bubbles:true}));"
         "return true;})()" % (J(data), entree, J(nom), J(typ)))


def fini(sec=90):
    return b.until("!!document.querySelector('#plan-view .gr-b, #plan-view .pl-scan-err, "
                   "#plan-view .pl-pages')", sec)


def cours():
    """les cours lus, tels qu'ils seront enregistres"""
    click(b, '#plan-view [data-act="saveReview"]')
    b.wait(0.5)
    return sorted(b.ev("""(function(){var T=JSON.parse(localStorage.getItem('justdo-discipline-plan')||'{}');
      T=(T.timetable||{}).classes||[];
      function h(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
      return T.map(function(c){return (c.day+' '+h(c.start)+'-'+h(c.end)+' '+c.subject+' '+
        (c.room||'')+' '+(c.week||'')).replace(/\\s+/g,' ').trim();});})()"""))


def erreur():
    return b.ev("(document.querySelector('#plan-view .pl-scan-err')||{}).innerText||''")


def toast():
    return b.ev("(document.querySelector('.jd-toast')||{}).innerText||''")


def neuf(extra='', w=1280, h=900):
    """appli vide, ecran de depart du planning"""
    b.goto(URL)
    b.ev("localStorage.clear();localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','9.9.9');" + DEPART_FAIT + FETE_VUE +
         extra + "true")
    b.reload()
    b.wait(0.8)
    b.ev("setView('plan');true")
    b.wait(0.5)
    click(b, '#plan-view [data-act="mode"][data-v="plan"]')
    b.wait(0.5)


def ecart(vu):
    return 'en trop %s ; manquent %s' % ([x for x in vu if x not in ATTENDU],
                                         [x for x in ATTENDU if x not in vu])


ICS = ('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1@test\r\n'
       'DTSTART:20270104T083000\r\nDTEND:20270104T102500\r\nRRULE:FREQ=WEEKLY\r\n'
       'SUMMARY:MATHEMATIQUES - MARTEL N.\r\nLOCATION:55\r\nEND:VEVENT\r\n'
       'BEGIN:VEVENT\r\nUID:2@test\r\nDTSTART:20270107T135000\r\nDTEND:20270107T144500\r\n'
       'RRULE:FREQ=WEEKLY\r\nSUMMARY:Économie - Hélène Été\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n')
# un PDF « protege » : le verrou suffit, le contenu n'est jamais ouvert
VERROU = (b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n'
          b'2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
          b'3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n'
          b'4 0 obj<</Filter/Standard/V 1/R 2/P -44/O<' + b'5a' * 32 + b'>/U<' + b'3c' * 32 +
          b'>>>endobj\ntrailer<</Root 1 0 R/Size 5/Encrypt 4 0 R/ID[<' + b'11' * 16 +
          b'><' + b'11' * 16 + b'>]>>\n%%EOF')

try:
    block_supabase(b)
    pdf, png = imprime(html([page(CASES, 'classe A')]))
    AUTRE = [c for c in CASES if c[0] < 2]
    deux, _ = imprime(html([page(AUTRE, 'classe B'), page(CASES, 'classe A')]))
    vide, _ = imprime('<!doctype html><p>Une lettre sans aucun emploi du temps, '
                      'mais avec bien assez de mots pour ne pas ressembler a un scan : '
                      'un deux trois quatre cinq six sept huit neuf dix onze douze.</p>')

    print('[PDF]')
    neuf()
    r.check('ecran de depart, sur PC : un seul bouton pour les fichiers', b.ev(
        "[...document.querySelectorAll('#plan-view input[type=file]')].map(e=>e.dataset.in)"
        ".join()") == 'file')
    r.check('aucun type de fichier grise sur telephone', b.ev(
        "document.querySelector('#plan-view input[data-in=\"file\"]').accept") == '')
    envoie(pdf, 'edt.pdf', 'application/pdf')
    fini()
    r.check('PDF lu, texte repris tel quel', b.ev(
        "document.querySelector('#plan-view').innerText").find('Lu dans ton PDF') >= 0, erreur())
    r.check('aucun cours incertain', b.ev(
        "document.querySelectorAll('#plan-view .gr-b.is-guess').length") == 0)
    b.shot('edt-1-pdf')
    vu = cours()
    r.check('les 18 cours du PDF : heures, matieres, salles, semaines', vu == ATTENDU, ecart(vu))
    r.check('semaines A et B : on demande laquelle est en cours',
            has(b, '#plan-view [data-act-change="abNow"]'))

    print('[Capture d ecran]')
    neuf()
    envoie(png, 'capture.png', 'image/png')
    fini()
    vu = cours()
    bons = [x for x in vu if x in ATTENDU]
    r.check('capture : tous les cours, aux bonnes heures',
            [x.split(' ')[:2] for x in vu] == [x.split(' ')[:2] for x in ATTENDU], ecart(vu))
    r.check('capture : au plus une salle ou un nom a corriger', len(bons) >= 17 and
            len(vu) == 18, ecart(vu))

    print('[PDF de plusieurs pages]')
    neuf()
    b.call('Emulation.setDeviceMetricsOverride', {'width': 390, 'height': 844,
           'deviceScaleFactor': 1, 'mobile': True})
    envoie(deux, 'edt.pdf', 'application/pdf')
    fini()
    r.check('deux emplois du temps : on choisit la page', b.ev(
        "document.querySelectorAll('#plan-view [data-act=\"pdfPage\"] img').length") == 2)
    r.check('choix lisible sur telephone', b.ev(
        "document.documentElement.scrollWidth<=390"))
    b.shot('edt-2-pages')
    click(b, '#plan-view [data-act="pdfPage"][data-i="1"]')
    fini()
    vu = cours()
    r.check('la page choisie est lue', vu == ATTENDU, ecart(vu))
    b.call('Emulation.clearDeviceMetricsOverride', {})

    print('[Messages clairs]')
    neuf()
    for nom, data, typ, mots in (
            ('PDF protege', b64(VERROU), 'application/pdf', 'mot de passe'),
            ('PDF abime', b64(b'%PDF-1.4\nrien du tout'), 'application/pdf', 'abîmé'),
            ('PDF sans emploi du temps', vide, 'application/pdf', 'dans ce PDF'),
            ('fichier inconnu', b64('bonjour'), 'text/plain', 'type de fichier'),
            ('faux .ics', b64('bonjour'), 'text/calendar', 'ne contient pas de calendrier'),
            ('calendrier vide', b64('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'), 'text/calendar',
             'aucun cours')):
        envoie(data, 'x.ics' if nom == 'faux .ics' else 'x', typ)
        b.until("(document.querySelector('#plan-view .pl-scan-err')||{innerText:''})"
                ".innerText.indexOf(%s)>=0" % J(mots), 30)
        r.check(nom + ' : message clair', mots in erreur(), erreur())
    b.shot('edt-3-erreur')
    r.check('on peut renvoyer un autre fichier depuis le message',
            has(b, '#plan-view .pl-scan input[data-in="file"]'))

    print('[.ics]')
    for nom, data in (('UTF-8', ICS.encode('utf-8')), ('UTF-8 avec marque', ICS.encode('utf-8-sig')),
                      ('UTF-16', ICS.encode('utf-16')), ('Windows', ICS.encode('cp1252'))):
        neuf()
        envoie(b64(data), 'edt.ics')
        fini(10)
        vu = cours()
        r.check('.ics en %s : cours et accents' % nom, len(vu) == 2 and
                vu[0] == '0 08:30-10:25 Mathématiques 55' and 'conomie' in vu[1] and
                'É' in vu[1], vu)
    b.mobile()
    neuf()
    r.check('ecran de depart, sur telephone : la photo et les fichiers', b.ev(
        "[...document.querySelectorAll('#plan-view input[type=file]')].map(e=>e.dataset.in)"
        ".join()") == 'photo,file')
    envoie(b64(ICS), 'edt.ics', 'text/calendar', 'photo')
    fini(10)
    r.check('.ics envoye par le bouton photo : lu quand meme', b.ev(
        "document.querySelectorAll('#plan-view .gr-b').length") == 2, erreur())
    b.bureau()

    print('[Import par-dessus un planning, puis erreur]')
    cours()
    click(b, '#plan-view [data-act="generate"]')
    b.wait(0.6)
    avant = b.ev("localStorage.getItem('justdo-discipline-plan')")
    regle(b)
    envoie(b64('bonjour'), 'x.txt', 'text/plain')
    fini(10)
    click(b, '#plan-view [data-act="restart"]')
    b.wait(0.4)
    r.check('import rate puis Retour : on revient aux reglages', has(b, '#plan-view .rg-list'))
    r.check('... les cours sont toujours la', b.ev(
        "JSON.stringify(JSON.parse(localStorage.getItem('justdo-discipline-plan')).timetable)") ==
        b.ev("JSON.stringify(JSON.parse(%s).timetable)" % J(avant)) and
        not has(b, '#plan-view .pl-sc-review'))
    envoie(b64('bonjour'), 'x.txt', 'text/plain')
    fini(10)
    click(b, '#plan-view [data-act="manual"]')
    b.wait(0.8)
    r.check('import rate puis a la main : on part des cours existants', b.ev(
        "document.querySelectorAll('#plan-view .gr-b').length") == 2)
    envoie(pdf, 'edt.pdf', 'application/pdf')
    b.until("document.querySelectorAll('#plan-view .gr-b').length===18", 40)
    vu = cours()
    r.check('le PDF remplace les anciens cours', vu == ATTENDU, ecart(vu))
    r.check('premieres semaines A/B : on demande laquelle est en cours',
            has(b, '#plan-view [data-act-change="abNow"]'))

    print('[Reseau]')
    hotes = b.ev("[...new Set(performance.getEntriesByType('resource').map(e=>e.name)"
                 ".filter(n=>/^http/.test(n)&&!n.startsWith(location.origin))"
                 ".map(n=>new URL(n).host))].filter(h=>!/supabase|education/.test(h))")
    r.check('seul jsDelivr contacte (rien n est envoye)',
            set(hotes) <= {'cdn.jsdelivr.net'}, hotes)

    print('[Import pendant les vacances]')
    for src in (horloge_le('2026-12-28'), AVANCE):
        b.call('Page.addScriptToEvaluateOnNewDocument', {'source': src})
    neuf()
    envoie(b64(ICS), 'edt.ics')
    fini(10)
    cours()
    click(b, '#plan-view [data-act="generate"]')
    b.wait(0.6)
    r.check('planning affiche', not has(b, '#plan-view .pl-sc-rhythm'))
    click(b, '#plan-view [data-act="holZone"][data-v="Zone C"]')
    b.wait(0.4)
    t = toast()
    r.check('zone choisie en vacances : les cours sont la, et leur date de retour',
            'tes 2 cours' in t and 'lundi 4 janvier' in t, t)
    regle(b, 'cours')
    b.wait(0.3)
    click(b, '#plan-view [data-act="saveReview"]')
    b.wait(0.4)
    t = toast()
    r.check('emploi du temps change en vacances : meme explication',
            'tes 2 cours' in t and '4 janvier' in t, t)
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
