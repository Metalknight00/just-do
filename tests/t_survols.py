# @parties-3
# Ce qui se clique s'eclaire sous la souris (survols.css), partout : pages et
# fenetres, mode minimal compris. Une seule exception : ce qui est desactive ou deja choisi. Sans la
# souris, au doigt et en Mode Performance, rien ne change et rien ne bouge.
# La page croit etre le lundi 4 janvier 2027 a 16:20.
import sys
from cdp import Report
from outils import J, click, has, partie
from outils_appli import Appli, errs, met
from outils_semaine import LUNDI, controle, focus_faits, semaine, tache

r = Report()
PAGE = '#app main section:not(.hidden)'
FENETRE = 'dialog[open]'

# Dans la page : la liste de ce qui se clique (une fois par sorte), et l'aspect
# d'un element, de ce qu'il contient et de la ligne ou il est pose.
OUTIL = r"""(function () {
  var SEL = 'button,a[href],summary,select,textarea,input:not([type=hidden]):not([type=file]),[role=button]';
  var P = ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor', 'transform', 'boxShadow',
    'filter', 'opacity', 'stroke', 'fill', 'textDecorationLine', 'textDecorationColor'];
  function vu(e) {
    var q = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (q.width < 3 || q.height < 3 || s.visibility === 'hidden' || s.pointerEvents === 'none') return false;
    for (var p = e; p && p !== document.body; p = p.parentElement)
      if (getComputedStyle(p).display === 'none' || +getComputedStyle(p).opacity < .02) return false;
    return true;
  }
  function nom(e) {
    var c = (typeof e.className === 'string' ? e.className : '').split(/\s+/)[0];
    if (c) return e.tagName.toLowerCase() + '.' + c;
    for (var p = e.parentElement; p && !p.id && !p.className; p = p.parentElement);
    return (p ? (p.id ? '#' + p.id : '.' + String(p.className).split(/\s+/)[0]) + ' > ' : '') + e.tagName.toLowerCase();
  }
  function aspect(x) { var c = getComputedStyle(x); return P.map(function (p) { return c[p]; }).join('|'); }
  window.__sv = {
    liste: function (rac, deja) {
      var o = [], n = {};
      deja.forEach(function (x) { n[x] = 1; });
      document.querySelectorAll(rac).forEach(function (z) { z.querySelectorAll(SEL).forEach(function (e) {
        if (e.matches('input[type=checkbox],input[type=radio]')) e = e.closest('label') || e;
        var s = nom(e);
        // un champ dans un reglage replie a une place, mais ne se voit pas
        if (n[s] || !vu(e) || !e.checkVisibility() || e.disabled || e.querySelector('input:disabled,input[type=radio]:checked')) return;
        // deja choisi : un onglet ou un jour ouvert n'a pas a reagir
        if (/(^|\s)(on|active)(\s|$)/.test(e.className) || e.getAttribute('aria-selected') === 'true') return;
        n[s] = 1; o.push(e);
      }); });
      this.L = o;
      return o.map(nom);
    },
    place: function (i) {
      var e = this.L[i];
      if (!e.isConnected) return null;
      if (document.activeElement) document.activeElement.blur();   // le champ qu'on remplit a deja son bord
      e.scrollIntoView({ block: 'center', behavior: 'instant' });
      var q = e.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
      var d = document.elementFromPoint(x, y);
      if (!d || !(e.contains(d) || d.contains(e))) { x = q.left + 6; y = q.top + 6; }
      return [x, y];
    },
    aspect: function (i) {
      var e = this.L[i], o = [aspect(e)], p = e.parentElement;
      [].slice.call(e.querySelectorAll('*'), 0, 12).forEach(function (x) { o.push(aspect(x)); });
      for (var k = 0; k < 2 && p && p.getBoundingClientRect().height < 190; k++, p = p.parentElement) o.push(aspect(p));
      return o.join('#');
    } };
  return 1;
})()"""


def souris(b, x, y):
    b.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y})


class Tour:
    """Passe la souris sur chaque sorte de bouton, une seule fois."""

    def __init__(self):
        self.vus, self.muets = [], []

    def passe(self, a, rac=PAGE, t=0.5):
        b = a.b
        b.wait(t)
        b.ev(OUTIL)
        # une page s'affiche en plusieurs fois : on attend que plus rien n'arrive
        noms = None
        for _ in range(20):
            tout = b.ev('__sv.liste(%s,[])' % J(rac))
            if tout and tout == noms:
                break
            noms = tout
            b.wait(0.25)
        noms = b.ev('__sv.liste(%s,%s)' % (J(rac), J(self.vus)))
        for i, nom in enumerate(noms):
            souris(b, 2, 2)
            ou = b.ev('__sv.place(%d)' % i)
            if not ou:
                continue
            b.wait(0.35)   # le survol d'avant a fini de s'eteindre
            avant = b.ev('__sv.aspect(%d)' % i)
            souris(b, *ou)
            b.wait(0.15)
            if b.ev('__sv.aspect(%d)' % i) == avant:
                self.muets.append(nom)
            self.vus.append(nom)
        souris(b, 2, 2)
        return self

    def bilan(self, quoi, mini):
        r.check('%s : tout ce qui se clique reagit (%d sortes)' % (quoi, len(self.vus)),
                not self.muets and len(self.vus) >= mini, self.muets or self.vus)


def ferme(a):
    a.b.ev("document.querySelectorAll('dialog[open]').forEach(d=>d.close());true")
    a.b.wait(0.4)


PLAN = semaine(agenda={LUNDI: [tache(), tache('tk2', 'Ranger mon sac', cat='perso', done=True),
                               tache('tk3', 'Dentiste', cat='perso', start=1140, end=1170)]},
               exams=[controle('2027-01-06'), controle('2027-01-15', 'Maths', 'ex_b2', chap=['Suites', 'Limites'])])
DONNEES = met(discipline_plan=PLAN, pomo_stats=focus_faits(j0102={'Maths': 50}, j0104={'NSI': 25}))
A1620 = (2027, 1, 4, 16, 20)


def appli(**k):
    k.setdefault('depart', A1620)
    return Appli(extra=DONNEES + k.pop('extra', ''), **k)


# ==========================================================================
if partie(1):
    print('[Discipline]')
    with appli(vue='plan') as a:
        t = Tour().passe(a)
        t.bilan('vue Jour', 14)
        a.b.shot('v1150-survols-jour')
        t = Tour()
        for v in ('week', 'month'):
            a.clic('#plan-view [data-v="%s"]' % v)
            t.passe(a)
        t.bilan('vues Semaine et Mois', 6)
        a.clic('#plan-view [data-act="mode"][data-v="list"]')
        Tour().passe(a).bilan('mode Liste', 8)
        a.clic('#plan-view [data-act="mode"][data-v="plan"]')
        a.clic('#plan-view [data-v="day"]')
        t = Tour()
        for sel in ('.pl-task-main', '.pl-exc', '.pl-exadd', '[data-act="remind"]'):
            a.clic('#plan-view ' + sel)
            t.passe(a, FENETRE)
            if sel == '.pl-exadd':      # la deuxieme etape : le programme
                a.b.ev("var f=document.querySelector('dialog[open] form');f.elements.subject.value='Maths';"
                       "f.elements.date.value='2027-01-20';f.dispatchEvent(new Event('input'));f.requestSubmit();true")
                t.passe(a, FENETRE)
                for pli in ('chap', 'reg'):
                    a.clic('dialog[open] [data-x=%s] summary' % pli, 0.4)
                    a.b.ev("document.activeElement.blur();true")      # un champ deja choisi ne change pas
                    t.passe(a, 'dialog[open] [data-x=%s]' % pli)
            ferme(a)
        a.clic('#plan-view [data-act="jrChoix"]')
        t.passe(a, FENETRE)
        ferme(a)
        t.bilan('fenetres tache, controle, importantes et rappels', 13)
        a.clic('#plan-view [data-act="jrPlus"]')
        Tour().passe(a, '#plan-view .dj-menu').bilan('menu « Plus »', 1)
        a.clic('#plan-view [data-act="jrPlus"]')
        a.clic('#plan-view [data-act="rhythm"]')
        t = Tour().passe(a)
        a.clic('#rg-l-heures')
        t.passe(a)
        a.b.ev("document.querySelector('.rg-back').click();true")
        if click(a.b, '#rg-l-cours'):
            t.passe(a)
        t.bilan('regler ma semaine', 5)

if partie(2):
    print('[Le reste du site]')
    with appli(vue='pomo') as a:
        t = Tour().passe(a)
        a.clic('#p-cfg-btn')
        t.passe(a, FENETRE)
        ferme(a)
        t.bilan('Pomodoro et ses reglages', 14)
        a.va('home')
        Tour().passe(a).bilan('Accueil', 8)
        t = Tour()
        for v in ('sleep', 'prod', 'gym'):
            a.va(v)
            t.passe(a)
            a.clic('#fab')
            t.passe(a, FENETRE)
            ferme(a)
        t.bilan('tableaux et saisie du jour', 8)
        a.va('cartes')
        a.b.ev("(async()=>{const D=window.JustDoCartes,e=await D.lire();const p=await D.paquet(e,"
               "{name:'Maths'});await D.ajouter(e,p.id,[{q:'2+2',a:'4'},{q:'3+3',a:'6'}]);return 1})()")
        a.va('home')
        a.va('cartes')
        t = Tour().passe(a)
        a.clic('.fc-deck')
        t.passe(a, FENETRE)
        ferme(a)
        t.bilan('cartes', 5)
        t = Tour()
        for v in ('settings', 'prog', 'meth', 'board'):
            a.va(v)
            t.passe(a)
        t.bilan('parametres, progres, methodes, classement', 10)
        a.va('home')
        if has(a.b, '#acc-chip'):
            a.clic('#acc-chip')
            Tour().passe(a, FENETRE).bilan('compte', 4)
            ferme(a)
        a.b.shot('v1150-survols-reste')

    print('[Mode minimal et premier lancement]')
    with appli(vue='home', extra="localStorage.setItem('justdo-minimal','true');") as a:
        t = Tour().passe(a)
        a.clic('#home-view [data-mn="changer"]')
        t.passe(a, FENETRE)
        ferme(a)
        a.clic('#home-view .mn-rond', 0.6)
        t.passe(a)
        a.clic('#home-view [data-mn="fait"]', 0.8)
        t.passe(a)
        a.clic('#home-view [data-mn="reglages"]', 0.6)
        t.passe(a, '.topbar')
        t.bilan('la page, « Changer » et « Retour »', 9)
    with appli(extra="localStorage.removeItem('justdo-depart');") as a:
        a.b.until("!!document.querySelector('#dp-ov.show .mn-choix')", 8)
        a.pose()
        Tour().passe(a, '#dp-ov').bilan('simple ou complet', 1)

if partie(3):
    print('[Le fichier : pour la souris, et rien ne bouge]')
    with appli(vue='plan') as a:
        f = "[...document.styleSheets].find(s=>/survols/.test(s.href||''))"
        haut = a.b.ev("[...(%s).cssRules].map(x=>x.media?x.media.mediaText:x.cssText)" % f)
        r.check('tout est reserve a la souris', haut == ['(hover: hover)'], haut)
        regles = a.b.ev("[...(%s).cssRules[0].cssRules].map(x=>[x.selectorText,[...x.style]])" % f)
        sans = [s for s, p in regles if ':hover' not in s and not all(q.startswith('transition') for q in p)]
        r.check('sans la souris, seules les transitions sont la', not sans, sans)
        ok = ('color', 'background-color', 'border-', 'box-shadow', 'text-decoration', 'text-underline', 'filter')
        bouge = [(s, q) for s, p in regles if ':hover' in s for q in p
                 if not q.startswith(ok) or 'width' in q or 'style' in q and 'border' in q]
        r.check('aucun survol ne deplace ni n\'agrandit', not bouge, bouge)
        dernier = a.b.ev("[...document.querySelectorAll('link[rel=stylesheet]')].map(x=>x.getAttribute('href')"
                         ".split('?')[0]).filter(x=>!/grille/.test(x)).pop()")
        r.check('charge en dernier', dernier == 'survols.css', dernier)

        print('[Au repos, la page est la meme qu\'avant]')
        a.b.call('Emulation.setEmulatedMedia', {'features': [{'name': 'prefers-reduced-motion', 'value': 'reduce'}]})
        photo = ("window.__ph=function(){return [...document.querySelectorAll('body *')].map(function(e){"
                 "var s=getComputedStyle(e),o='';for(var i=0;i<s.length;i++)if(s[i].indexOf('transition')<0)"
                 "o+=s[i]+':'+s.getPropertyValue(s[i])+';';return [e.tagName+'.'+e.className,o]})};1")
        a.b.ev(photo)
        for v in ('plan', 'pomo', 'home', 'settings', 'cartes', 'sleep'):
            a.va(v)
            souris(a.b, 2, 2)
            a.b.wait(0.4)
            dif = a.b.ev("(function(){var f=%s,x=__ph();f.disabled=true;var y=__ph();f.disabled=false;"
                         "return [x.length,x.filter(function(e,i){return e[1]!==y[i][1]}).map(function(e){"
                         "return e[0]})]})()" % f)
            r.check('%s : rien ne change (%d elements)' % (v, dif[0]), dif[0] > 200 and not dif[1], dif[1][:6])

    print('[Au doigt]')
    with appli(vue='plan', tel=True) as a:
        r.check('le telephone ne lit pas ces regles', a.b.ev("matchMedia('(hover: hover)').matches") is False)
        a.b.shot('v1150-survols-tel')


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
