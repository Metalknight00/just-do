# Nouveautes de la v1.6.0 (reprises de la version de l'auteur et adaptees) :
# premier lancement guide, 4 onglets, serie unique avec jokers, voeu,
# Progres, bilan de la semaine, « Si… alors… », bouton Focus, export vers
# l'agenda, page pub, confidentialite. Et toujours : aucune mesure
# d'audience, aucun Discord. L'heure de la page est fixee a 15:00.
import sys
from cdp import Browser, Report
from outils import (URL, BASE, J, VERSION, block_supabase, click, has, text,
                    fill, regle, vis, DEPART_FAIT)

CLOCK = r"""
(function () {
  var RD = Date;
  var n0 = new RD();
  var off = new RD(n0.getFullYear(), n0.getMonth(), n0.getDate(), 15, 0, 0)
    .getTime() - RD.now();
  class FD extends RD {
    constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); }
    static now() { return RD.now() + off; }
  }
  window.Date = FD;
  // Telechargements : on note le fichier au lieu de l'ecrire sur le disque
  var oc = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download) { window.__dl = this.download; return; }
    return oc.call(this);
  };
  var ou = URL.createObjectURL;
  URL.createObjectURL = function (o) {
    if (o && o.type && o.type.indexOf('calendar') >= 0) {
      o.text().then(function (t) { window.__ics = t; });
    }
    return ou.call(URL, o);
  };
})();
"""

KEY = """(function(o){var d=new Date();d.setDate(d.getDate()+o);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+
  String(d.getDate()).padStart(2,'0');})"""

r = Report()
b = Browser(1280, 900)


def dk(o):
    return b.ev(KEY + '(%d)' % o)


def serie():
    return b.ev("window.JustDoSerie.get()")


try:
    block_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': CLOCK})

    print('[Premier lancement guide]')
    b.goto(URL)
    b.ev("localStorage.clear();localStorage.setItem('justdo-lang','fr');"
         "localStorage.setItem('justdo-seen-version','9.9.9');true")
    b.reload()
    ok = b.until("!!document.querySelector('#dp-ov .mn-choix')", 12)
    r.check('avant tout : simple ou complet', ok)
    click(b, '#dp-ov [data-mode="tout"]')
    ok = b.until("!!document.querySelector('#voeu-ov textarea.voeu-in')", 12)
    r.check('etape 1 : le voeu', ok)
    r.check('« etape 1 sur 3 »',
            '1 sur 3' in text(b, '#voeu-ov .voeu-kicker').lower(),
            text(b, '#voeu-ov .voeu-kicker'))
    b.wait(0.6)
    b.shot('nv-01-depart-voeu')
    fill(b, '#voeu-ov textarea.voeu-in', 'Quelqu\'un qui tient parole')
    click(b, '#voeu-ov [data-save]')
    b.wait(0.3)
    v = b.ev("JSON.parse(localStorage.getItem('justdo-voeu')||'null')")
    r.check('voeu enregistre', bool(v) and v.get('text') ==
            'Quelqu\'un qui tient parole', v)
    ok = b.until("!!document.querySelector('#dp-ov [data-goal]')", 6)
    r.check('etape 2 : choisir par quoi commencer', ok)
    click(b, '#dp-ov [data-goal="plan"]')
    ok = b.until("!!document.querySelector('#dp-ov [data-later]')", 4)
    r.check('etape 3 : la premiere action', ok)
    click(b, '#dp-ov [data-later]')
    b.wait(0.8)
    dp = b.ev("JSON.parse(localStorage.getItem('justdo-depart')||'null')")
    r.check('premier lancement termine', bool(dp) and dp.get('done') is True and
            dp.get('goal') == 'plan', dp)
    b.reload()
    b.wait(3.5)
    r.check('pas de deuxieme lancement guide', not has(b, '#dp-ov') and
            not has(b, '#voeu-ov textarea'))

    print('[Voeu : « Plus tard » retenu]')
    b.ev("localStorage.removeItem('justdo-voeu');"
         "localStorage.removeItem('justdo-voeu-later');true")
    b.reload()
    ok = b.until("!!document.querySelector('#voeu-ov textarea.voeu-in')", 12)
    r.check('sans voeu : la question revient a l\'ouverture', ok)
    click(b, '#voeu-ov [data-later]')
    b.wait(0.6)
    b.reload()
    b.wait(4.5)
    r.check('« Plus tard » : pas redemande a l\'ouverture suivante',
            not has(b, '#voeu-ov textarea'))
    b.ev("localStorage.setItem('justdo-voeu',%s);true" % J(J(
        {'text': "Quelqu'un qui tient parole", 'at': 1})))

    print('[4 onglets]')
    tabs = b.ev("[...document.querySelectorAll('#tabbar button[data-go]')]"
                ".map(function(x){return x.dataset.go;})")
    r.check('barre du bas : Aujourd\'hui, Suivi, Focus, Progres',
            tabs == ['home', 'habit', 'pomo', 'prog'], tabs)
    labels = b.ev("[...document.querySelectorAll('#tabbar button[data-go] span')]"
                  ".map(function(x){return x.textContent.trim();})")
    r.check('chaque onglet a un nom', all(labels) and len(labels) == 4, labels)
    click(b, '#nav-prog')
    b.wait(0.6)
    r.check('Progres s\'ouvre', vis(b, '#prog-view'))

    print('[Serie unique et jokers]')
    b.ev("""(function(k){
      var prod = {};
      for (var i = 8; i >= 2; i--) prod[k(-i)] = 2;
      prod[k(0)] = 1;
      localStorage.setItem('justdo-data', JSON.stringify({ prod: prod }));
      localStorage.setItem('justdo-serie', JSON.stringify({ v: 1, seed: null, best: 0 }));
      localStorage.removeItem('justdo-pomo-stats');
      return true;
    })(%s)""" % KEY)
    s = serie()
    r.check('7 jours d\'affilee + aujourd\'hui, un jour rate entre : serie 8',
            s['count'] == 8, s['count'])
    r.check('le joker gagne a 7 jours sauve le jour rate',
            s['status'].get(dk(-1)) == 'j' and s['jokers'] == 0,
            (s['status'].get(dk(-1)), s['jokers']))
    r.check('aujourd\'hui compte', s['todayOn'] is True)
    b.ev("""(function(k){
      localStorage.setItem('justdo-data', '{}');
      localStorage.setItem('justdo-serie', JSON.stringify({ v: 1, seed: null, best: 0 }));
      var by = {}; by[k(-1)] = 2; by[k(0)] = 1;
      localStorage.setItem('justdo-pomo-stats', JSON.stringify({ sessions: 3,
        totalMinutes: 75, byDay: by, minByDay: {} }));
      return true;
    })(%s)""" % KEY)
    s = serie()
    r.check('Pomodoros notes avant la v1.6.0 (byDay seul) : comptes dans la serie',
            s['count'] == 2 and s['todayOn'] is True, (s['count'], s['todayOn']))

    print('[Progres]')
    b.ev("""(function(k){
      var prod = {};
      for (var i = 8; i >= 2; i--) prod[k(-i)] = 2;
      prod[k(0)] = 1;
      localStorage.setItem('justdo-data', JSON.stringify({ prod: prod }));
      localStorage.setItem('justdo-serie', JSON.stringify({ v: 1, seed: null, best: 0 }));
      localStorage.removeItem('justdo-pomo-stats');
      return true;
    })(%s)""" % KEY)
    b.ev("setView('home');setView('prog');true")
    b.wait(0.8)
    r.check('Progres : la serie', text(b, '#prog-view .pg-sr-n b') == '8',
            text(b, '#prog-view .pg-sr-n b'))
    r.check('Progres : le voeu', 'tient parole' in text(b, '#prog-view .pg-vtext'),
            text(b, '#prog-view .pg-vtext'))
    r.check('Progres : le rang', has(b, '#prog-view .pg-rk-tx b'))
    b.shot('nv-02-progres')

    print('[Bilan de la semaine]')
    mon = b.ev("""(function(){var d=new Date();d.setHours(0,0,0,0);
      d.setDate(d.getDate()-((d.getDay()+6)%7));
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+
      String(d.getDate()).padStart(2,'0');})()""")
    b.ev("""(function(k){
      var by = {}, mi = {}, su = {};
      by[k(0)] = 2; mi[k(0)] = 35; su[k(0)] = { 'Maths ch. 4': 35 };
      localStorage.setItem('justdo-pomo-stats', JSON.stringify({ sessions: 2,
        totalMinutes: 35, byDay: by, minByDay: mi, history: by, bySubj: su }));
      return true;
    })(%s)""" % KEY)
    b.ev("window.JustDoBilan.open(%s);true" % J(mon))
    b.wait(1.0)
    # toutes les pages du bilan (innerText ne lit que celle affichee)
    bt = b.ev("(document.querySelector('.bl')||{}).textContent||''")
    r.check('bilan ouvert', vis(b, '.bl'))
    r.check('temps de concentration en minutes (minByDay)', '35 min' in bt, bt[:200])
    r.check('temps par matiere', 'Maths ch. 4' in bt)
    b.shot('nv-03-bilan')
    b.ev("""(function(k){
      var by = {}; by[k(0)] = 2;
      localStorage.setItem('justdo-pomo-stats', JSON.stringify({ sessions: 2,
        totalMinutes: 50, byDay: by }));
      return true;
    })(%s)""" % KEY)
    b.ev("window.JustDoBilan.open(%s);true" % J(mon))
    b.wait(0.8)
    r.check('jours d\'avant minByDay : 25 min par Pomodoro', '50 min' in
            b.ev("(document.querySelector('.bl')||{}).textContent||''"))
    b.key('Escape')
    b.wait(0.5)
    b.ev("(function(){var x=document.querySelector('.bl [data-close],.bl .bl-x');"
         "if(x) x.click();return true;})()")
    b.wait(0.5)

    print('[Planifier : Si… alors…, Focus, agenda]')
    # un pomodoro hier : sans lui, la page propose de repartir doucement
    b.ev("""(function(k){
      var by = {}; by[k(-1)] = 1; by[k(0)] = 2;
      localStorage.setItem('justdo-pomo-stats', JSON.stringify({ sessions: 3,
        totalMinutes: 75, byDay: by }));
      var d = new Date();
      var dw = (d.getDay() + 6) %% 7;
      var R = [[], [], [], [], [], [], []];
      R[dw] = [{ id: 's-phys', type: 'prod', title: 'Révisions physique',
        start: 960, end: 1020 }];
      localStorage.setItem('justdo-discipline-plan', JSON.stringify({ version: 2,
        updated: Date.now(), config: {}, timetable: null, routine: R, agenda: {},
        overrides: {}, done: {}, view: 'day' }));
      return true;
    })(%s)""" % KEY)
    b.reload()
    b.wait(1.5)
    b.ev("(function(){var o=document.querySelector('.bl');"
         "if(o) o.hidden=true;return true;})()")
    b.ev("setView('plan');true")
    b.wait(0.8)
    click(b, '#plan-view [data-act="slot"]')
    b.wait(0.6)
    r.check('champ « Si… alors… » dans le creneau',
            has(b, 'dialog[open] input[name="ifThen"]'))
    fill(b, 'dialog[open] input[name="ifThen"]',
         'Si je bloque, alors je relis le cours 5 min')
    b.ev("document.querySelector('dialog[open] form').requestSubmit();true")
    b.wait(0.8)
    r.check('« Si… alors… » affiche sur le creneau',
            'je relis le cours' in text(b, '#plan-view .pl-ev-if'),
            text(b, '#plan-view .pl-ev-if'))
    regle(b)
    r.check('« Régler ma semaine » : « Ajouter à mon agenda »',
            'Ajouter à mon agenda' in text(b, '#plan-view [data-act="ics"]'),
            text(b, '#plan-view [data-act="ics"]'))
    click(b, '#plan-view [data-act="ics"]')
    b.until("!!window.__ics", 4)
    ics = b.ev("window.__ics") or ''
    r.check('fichier agenda telecharge', b.ev("window.__dl") ==
            'just-do-rappels.ics', b.ev("window.__dl"))
    r.check('agenda : le creneau, avec une alerte avant',
            'BEGIN:VCALENDAR' in ics and 'Révisions physique' in ics and
            'BEGIN:VALARM' in ics, ics[:120])
    b.shot('nv-04-planifier')
    b.ev("setView('home');true")
    b.wait(0.8)
    r.check('accueil : le creneau a venir et son « Si… alors… »',
            'je relis le cours' in text(b, '#home-view .hm-now-if'),
            text(b, '#home-view .hm-now'))
    b.shot('nv-05-accueil')
    b.ev("setView('plan');true")
    b.wait(0.6)
    r.check('bouton Focus sur le creneau', has(b, '#plan-view [data-act="focus"]'))
    click(b, '#plan-view [data-act="focus"]')
    b.wait(1.0)
    r.check('Focus : le Pomodoro demarre', vis(b, '#pomo-view') and
            b.ev("window.pomoFocusOn()") is True)
    st = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")
    r.check('Focus : relie au creneau', (st.get('link') or {}).get('title') ==
            'Révisions physique', st.get('link'))
    b.shot('nv-06-focus')

    print('[Parametres]')
    b.ev("setView('settings');true")
    b.wait(0.6)
    r.check('version affichee : v' + VERSION,
            text(b, '#settings-view .st-ver').endswith('v' + VERSION),
            text(b, '#settings-view .st-ver'))
    r.check('carte des rappels', has(b, '#settings-view .nt-card'))
    st_txt = text(b, '#settings-view')
    r.check('pas de Discord dans les parametres', 'discord' not in st_txt.lower())
    r.check('choix de la langue garde', has(b, '#settings-view [data-setlang="en"]'))

    print('[Aucune mesure d\'audience, aucun Discord]')
    res = b.ev("performance.getEntriesByType('resource').map(function(e){"
               "return e.name;})")
    ext = [u for u in res if not u.startswith(BASE.rstrip('/')) and
           not u.startswith('data:') and not u.startswith('blob:')]
    r.check('aucune requete vers un autre site', not ext, ext[:5])
    html = b.ev("document.documentElement.outerHTML").lower()
    r.check('ni goatcounter ni discord dans la page',
            'goatcounter' not in html and 'discord.gg' not in html)
    r.check('pas de fonction de mesure', b.ev("typeof window.jdTrack") == 'undefined')

    print('[Page pub]')
    b.goto(BASE + 'pub.html')
    b.wait(1.0)
    page = b.ev("document.documentElement.outerHTML")
    r.check('pub : ton adresse', 'metalknight00.github.io/just-do' in page)
    r.check('pub : plus l\'adresse de l\'auteur', 'road-to-x.github.io' not in page)
    r.check('pub : sans credit de l\'auteur', 'roadto_x' not in page.lower() and
            'road-to-x' not in page.lower())
    r.check('pub : pas de film MP4 de l\'auteur a telecharger',
            not has(b, '#bDl') and '.mp4' not in page)
    b.ev("window.pubSeek(41.5);true")
    b.wait(0.5)
    b.shot('nv-07-pub-fin')

    b.goto(BASE + 'trailer.html')
    b.wait(0.6)
    tr = b.ev("document.documentElement.outerHTML").lower()
    # (« Mode TikTok » = le mode d'enregistrement vertical, pas un credit)
    r.check('bande-annonce : sans credit de l\'auteur', 'roadto_x' not in tr and
            'tiktok.com' not in tr)

    print('[Confidentialite]')
    b.goto(BASE + 'confidentialite.html?lang=fr')
    b.wait(0.6)
    ct = text(b, 'body')
    for h in ['Classement (facultatif)', 'Classement entre amis (facultatif)',
              'Rappels (facultatifs)',
              'Pas de mesure d\'audience', 'Images à partager', 'Sonneries',
              'Vacances scolaires', 'Cartes de révision']:
        r.check('section « %s »' % h, h in ct)
    r.check('pas de contact ni d\'adresse e-mail', 'mailto:' not in
            b.ev("document.documentElement.outerHTML") and '@' not in ct)
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
