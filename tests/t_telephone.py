# Telephone (390 x 844 puis 360 x 740, ecran tactile), en francais : barre
# du haut sur une ligne, glisser entre les onglets, retour Android, barre
# cachee au defilement, planning et fenetres en feuille du bas.
import sys
from cdp import Browser, Report
from outils import block_supabase, vis, click, has, start

b = Browser(390, 844)
r = Report()


def jswipe(x1, y1, x2, y2):
    """Glissement envoye a la page seule (sans le geste retour de Chrome)."""
    return b.ev("""(function(x1,y1,x2,y2){
      var el=document.elementFromPoint(x1,y1);
      var mk=function(x,y){return new Touch({identifier:7,target:el,clientX:x,clientY:y});};
      var o=function(list,ch){return {bubbles:true,cancelable:true,touches:list,changedTouches:ch};};
      el.dispatchEvent(new TouchEvent('touchstart',o([mk(x1,y1)],[mk(x1,y1)])));
      el.dispatchEvent(new TouchEvent('touchmove',o([mk(x2,y2)],[mk(x2,y2)])));
      el.dispatchEvent(new TouchEvent('touchend',o([],[mk(x2,y2)])));
      return true;
    })(%d,%d,%d,%d)""" % (x1, y1, x2, y2))


def active_tab():
    return b.ev("(function(){var e=document.querySelector("
                "'#tabbar button.active');return e?e.dataset.go:null;})()")


def topbar():
    return b.ev("""(function(){
      var t=document.querySelector('.topbar').getBoundingClientRect();
      var ti=document.getElementById('page-title').getBoundingClientRect();
      var ch=document.getElementById('rk-chip');
      var c=ch?ch.getBoundingClientRect():null;
      return {h:Math.round(t.height), titleTop:Math.round(ti.top),
        chipTop:c?Math.round(c.top):null, chipRight:c?Math.round(c.right):null,
        sw:document.documentElement.scrollWidth, iw:window.innerWidth};
    })()""")


def one_line(tb):
    return tb['h'] < 72 and abs(tb['titleTop'] - tb['chipTop']) < 14


try:
    block_supabase(b)
    b.mobile(390, 844)
    start(b)
    b.wait(0.2)

    print('[Barre du haut, 390 px]')
    tb = topbar()
    r.check('barre du haut sur une ligne', one_line(tb), tb)
    r.check('pas de defilement horizontal', tb['sw'] <= tb['iw'], tb)
    r.check('pastilles dans l\'ecran', tb['chipRight'] <= tb['iw'], tb)
    r.check('texte "Compte" masque (<420 px)', b.ev(
        "(function(){var e=document.querySelector('.acc-chip-txt');"
        "return !e || getComputedStyle(e).display==='none';})()"))
    b.wait(0.6)
    b.shot('tel-01-accueil')

    print('[Glisser entre les onglets, retour]')
    jswipe(300, 470, 70, 478)
    b.wait(0.6)
    r.check('glisser a gauche -> Suivi', active_tab() == 'habit', active_tab())
    jswipe(300, 470, 70, 478)
    b.wait(0.6)
    r.check('glisser a gauche -> Pomodoro', active_tab() == 'pomo', active_tab())
    jswipe(70, 470, 300, 478)
    b.wait(0.6)
    r.check('glisser a droite -> Suivi', active_tab() == 'habit', active_tab())
    b.ev("history.back();true")
    b.wait(0.8)
    r.check('retour -> Accueil', vis(b, '#home-view'))

    print('[Barre cachee au defilement]')
    b.ev("setView('meth');true")  # page longue (plus d'onglet en bas)
    b.wait(0.8)
    b.ev("window.scrollTo(0, 100000);true")
    b.wait(0.5)
    r.check('descendre -> barre cachee', b.ev(
        "document.querySelector('.topbar').classList.contains('tb-hide')"))
    b.ev("window.scrollTo(0, 120);true")
    b.wait(0.5)
    r.check('remonter -> barre revenue', not b.ev(
        "document.querySelector('.topbar').classList.contains('tb-hide')"))
    b.ev("window.scrollTo(0, 0);true")

    print('[Planning sur telephone]')
    click(b, '#tabbar [data-go="home"]')
    b.wait(0.6)
    click(b, '#home-view .home-feat')
    b.wait(0.8)
    r.check('premier lancement : liste ou planning ?', b.ev(
        "Array.from(document.querySelectorAll('#plan-view [data-act=\"mode\"]'))"
        ".map(function(e){return e.getAttribute('data-v');}).join()") == 'list,plan')
    tb = topbar()
    r.check('pas de defilement horizontal (choix)', tb['sw'] <= tb['iw'], tb)
    b.wait(0.4)
    b.shot('tel-02a-choix')
    click(b, '#plan-view [data-act="mode"][data-v="plan"]')
    b.wait(0.5)
    r.check('ecran de depart du planning', has(b, '#plan-view .pl-sc-start'))
    tb = topbar()
    r.check('pas de defilement horizontal (depart)', tb['sw'] <= tb['iw'], tb)
    b.wait(0.5)
    b.shot('tel-02-planning-depart')
    click(b, '#plan-view [data-act="noclass"]')
    b.wait(0.6)
    r.check('ecran du rythme', has(b, '#plan-view .pl-sc-rhythm'))
    tb = topbar()
    r.check('pas de defilement horizontal (rythme)', tb['sw'] <= tb['iw'], tb)
    b.shot('tel-03-rythme')
    click(b, '#plan-view [data-act="generate"]')
    b.wait(1.0)
    r.check('semaine creee', has(b, '#plan-view .pl-sc-board'))
    tb = topbar()
    r.check('pas de defilement horizontal (journee)', tb['sw'] <= tb['iw'], tb)
    r.check('barre du haut sur une ligne (planning)', one_line(tb), tb)
    b.wait(0.8)
    b.shot('tel-04-journee')
    click(b, '#plan-view [data-act="view"][data-v="week"]')
    b.wait(0.6)
    tb = topbar()
    r.check('vue Semaine sans debordement', has(b, '#plan-view .pl-week') and
            tb['sw'] <= tb['iw'], tb)
    b.shot('tel-05-semaine')
    click(b, '#plan-view [data-act="view"][data-v="month"]')
    b.wait(0.6)
    tb = topbar()
    r.check('vue Mois sans debordement', has(b, '#plan-view .pl-month') and
            tb['sw'] <= tb['iw'], tb)
    b.shot('tel-06-mois')
    click(b, '#plan-view [data-act="view"][data-v="day"]')
    b.wait(0.6)
    # tard le soir, tous les creneaux du jour sont ranges sous « Plus tôt »
    if not vis(b, '#plan-view [data-act="slot"]'):
        click(b, '#plan-view [data-act="past"]')
        b.wait(0.4)
    click(b, '#plan-view [data-act="slot"]')
    b.wait(0.7)
    r.check('fenetre du creneau en feuille du bas', b.ev(
        "(function(){var d=document.querySelector('dialog[open]');if(!d) "
        "return false;var r=d.getBoundingClientRect();"
        "return Math.abs(r.bottom-window.innerHeight)<6;})()"))
    b.shot('tel-07-creneau')
    b.ev("history.back();true")
    b.wait(0.8)
    r.check('retour Android ferme la fenetre', not has(b, 'dialog[open]'))
    r.check('... et reste sur le planning', vis(b, '#plan-view'))
    click(b, '#plan-view [data-act="remind"]')
    b.wait(0.7)
    r.check('fenetre « Rappels » en feuille du bas', b.ev(
        "(function(){var d=document.querySelector('dialog[open]');if(!d) "
        "return false;var r=d.getBoundingClientRect();"
        "return Math.abs(r.bottom-window.innerHeight)<6;})()"))
    b.ev("history.back();true")
    b.wait(0.8)

    print('[Petit ecran 360 px]')
    b.mobile(360, 740)
    b.reload()
    b.wait(1.2)
    click(b, '#nav-plan')
    b.wait(0.8)
    tb = topbar()
    r.check('360 px : barre sur une ligne', one_line(tb), tb)
    r.check('360 px : pas de defilement horizontal', tb['sw'] <= tb['iw'], tb)
    b.shot('tel-08-planning-360')
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
