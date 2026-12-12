# Planning : rappels au debut des creneaux et bouton « Lancer un Pomodoro ».
# L'heure de la page est fixee a 15:00 (aujourd'hui) a chaque chargement, et
# les notifications sont simulees : rien ne s'affiche vraiment a l'ecran.
import sys
from cdp import Browser, Report
from outils import (URL, J, ROOT, block_supabase, click, has, text, fill)
import os

# Avant les scripts de la page : horloge a 15:00 et fausses notifications.
# localStorage.__perm = permission ('default', 'granted', 'denied'),
# __permAnswer = reponse a la demande, __blur = '1' pour une page en
# arriere-plan. Les notifications sont notees dans sessionStorage.__notifs.
SHIM = r"""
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
  function rec(kind, title, opt) {
    opt = opt || {};
    var l = JSON.parse(sessionStorage.getItem('__notifs') || '[]');
    l.push({ kind: kind, title: title, body: opt.body || '', tag: opt.tag || '',
      data: opt.data || null,
      actions: (opt.actions || []).map(function (x) { return x.action; }) });
    sessionStorage.setItem('__notifs', JSON.stringify(l));
  }
  function FN(title, opt) { rec('page', title, opt); this.close = function () {}; }
  Object.defineProperty(FN, 'permission', {
    get: function () { return localStorage.getItem('__perm') || 'default'; } });
  FN.requestPermission = function (cb) {
    var a = localStorage.getItem('__permAnswer') || 'denied';
    localStorage.setItem('__perm', a);
    localStorage.setItem('__asked', String(1 + (+localStorage.getItem('__asked') || 0)));
    if (cb) cb(a);
    return Promise.resolve(a);
  };
  window.Notification = FN;
  if (window.ServiceWorkerRegistration) {
    ServiceWorkerRegistration.prototype.showNotification = function (t, o) {
      rec('sw', t, o);
      return Promise.resolve();
    };
  }
  Document.prototype.hasFocus = function () {
    return localStorage.getItem('__blur') !== '1';
  };
  // localStorage.__hidden = '1' : onglet cache
  var hid = function () { return localStorage.getItem('__hidden') === '1'; };
  Object.defineProperty(Document.prototype, 'visibilityState', {
    configurable: true, get: function () { return hid() ? 'hidden' : 'visible'; } });
  Object.defineProperty(Document.prototype, 'hidden', {
    configurable: true, get: hid });
})();
"""

# Planning du jour (l'heure de la page est 15:00) :
# 14:55-15:25 Revisions maths (travail) = creneau en cours
# 14:58-15:40 Gouter (repas : pas de rappel par defaut)
# 15:03-16:00 Footing (sport)
# 14:30-14:40 Lecture (travail, deja fini)
# 14:59 tache « Expose » (a heure fixe)
PLAN = r"""(function () {
  var d = new Date();
  var dw = (d.getDay() + 6) % 7;
  var k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') +
    '-' + String(d.getDate()).padStart(2, '0');
  var R = [[], [], [], [], [], [], []];
  R[dw] = [
    { id: 's-maths', type: 'prod', title: 'Révisions maths', start: 895, end: 925 },
    { id: 's-gouter', type: 'meal', title: 'Goûter', start: 898, end: 940 },
    { id: 's-foot', type: 'sport', title: 'Footing', start: 903, end: 960 },
    { id: 's-lect', type: 'prod', title: 'Lecture', start: 870, end: 880 }
  ];
  var ag = {};
  ag[k] = [{ id: 't-expo', title: 'Exposé', start: 899, end: 930, cat: 'task',
    done: false, struck: false }];
  localStorage.setItem('justdo-discipline-plan', JSON.stringify({ version: 2,
    updated: Date.now(), config: {}, timetable: null, routine: R, agenda: ag,
    overrides: {}, done: {}, view: 'day' }));
  return k;
})()"""

r = Report()
b = Browser(1280, 900)


def pomo():
    return b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')||'{}')")


def shown(view):
    return b.ev("!document.getElementById(%s).classList.contains('hidden')"
                % J(view))


def notifs():
    return b.ev("JSON.parse(sessionStorage.getItem('__notifs')||'[]')") or []


def rem_toast():
    return text(b, '.pl-toast.pl-toast-rem')


def plan_view():
    b.ev("setView('plan');true")
    b.wait(0.6)


def reload_plan():
    b.reload()
    b.wait(0.6)
    plan_view()


def open_remind():
    click(b, '#plan-view [data-act="remind"]')
    b.wait(0.4)
    return b.ev("!!document.querySelector('dialog.pl-dlg[open] "
                "input[name=\"on\"]')")


def dlg_sel(sel):
    return 'dialog.pl-dlg[open] ' + sel


try:
    block_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': SHIM})
    b.goto(URL)
    day = b.ev("localStorage.setItem('justdo-lang','fr');"
               "localStorage.setItem('justdo-seen-version','9.9.9');" + PLAN)
    reload_plan()

    print('[Planning du jour]')
    r.check('heure de la page : 15:00', b.ev(
        "new Date().getHours()") == 15)
    r.check('bouton « Rappels » (eteint)', has(b, '#plan-view [data-act="remind"]')
            and 'Rappels' in text(b, '#plan-view [data-act="remind"]') and
            not b.ev("document.querySelector('#plan-view [data-act=\"remind\"]')"
                     ".classList.contains('on')"))
    r.check('« En ce moment » : Revisions maths',
            'Révisions maths' in text(b, '#plan-view .pl-nowbar'))
    r.check('bouton « Lancer un Pomodoro » sous le bandeau',
            text(b, '#plan-view .pl-nowgrp .pl-nowpomo') == 'Lancer un Pomodoro')
    b.ev('window.scrollTo(0,0);true')
    b.wait(0.4)
    b.shot('rappels-1-planning')

    print('[Lancer un Pomodoro]')
    b.ev("localStorage.setItem('justdo-pomo-state', JSON.stringify("
         "{mode:'short', preset:'a', rem:120, run:false, endAt:null, "
         "doneCount:0}));true")
    reload_plan()
    click(b, '#plan-view .pl-nowpomo')
    b.wait(0.6)
    st = pomo()
    left = (st.get('endAt') or 0) - b.ev("Date.now()")
    r.check('page Pomodoro ouverte', shown('pomo-view') and
            not shown('plan-view'))
    r.check('Focus lance (la pause courte est remplacee)',
            st.get('run') is True and st.get('mode') == 'focus' and
            left > 20 * 60000, st)
    plan_view()
    r.check('bandeau : « Pomodoro en cours »',
            'en cours' in text(b, '#plan-view .pl-nowpomo'))
    click(b, '#plan-view .pl-nowpomo')
    b.wait(0.5)
    r.check('2e clic : le minuteur continue (pas de redemarrage)',
            pomo().get('endAt') == st.get('endAt') and shown('pomo-view'))
    plan_view()
    click(b, '#plan-view [data-act="slot"][data-id="s-foot"]')
    b.wait(0.4)
    r.check('creneau de sport : pas de bouton Pomodoro', has(
        b, 'dialog.pl-dlg[open]') and not has(b, dlg_sel('.pl-pomo-go')))
    b.key('Escape', 'Escape', 27)
    b.wait(0.4)
    click(b, '#plan-view [data-act="slot"][data-id="s-maths"]')
    b.wait(0.4)
    r.check('creneau de travail : bouton Pomodoro dans la fenetre',
            has(b, dlg_sel('.pl-pomo-go')))
    b.shot('rappels-2-creneau')
    click(b, dlg_sel('.pl-pomo-go'))
    b.wait(0.6)
    r.check('... qui ferme la fenetre et ouvre le Pomodoro',
            not has(b, 'dialog.pl-dlg[open]') and shown('pomo-view'))

    print('[Reglage des rappels]')
    b.ev("localStorage.removeItem('justdo-plan-remind-log');"
         "localStorage.setItem('__perm','default');"
         "localStorage.setItem('__permAnswer','denied');true")
    reload_plan()
    r.check('fenetre « Rappels »', open_remind())
    r.check('eteints par defaut, options grisees', b.ev(
        "(function(){var f=document.querySelector('dialog.pl-dlg[open] form');"
        "return !f.elements.on.checked && f.elements.lead.disabled;})()"))
    r.check('4 choix d\'heure', b.ev(
        "document.querySelectorAll('dialog.pl-dlg[open] select[name=\"lead\"]"
        " option').length") == 4)
    kinds = b.ev("Array.from(document.querySelectorAll('dialog.pl-dlg[open] "
                 ".pl-cat input')).map(function(i){return i.name+(i.checked?"
                 "'+':'-');})")
    r.check('5 types, travail/sport/taches coches par defaut', kinds == [
        'k-prod+', 'k-sport+', 'k-task+', 'k-school-', 'k-other-'], kinds)
    dtx = text(b, 'dialog.pl-dlg[open]')
    r.check('explique la demande d\'autorisation',
            'te demandera d\'autoriser' in dtx)
    r.check('dit que l\'appli doit rester ouverte',
            'Si tu fermes l\'appli' in dtx)
    b.ev("(function(){var f=document.querySelector('dialog.pl-dlg[open] form');"
         "f.elements.on.click();return true;})()")
    r.check('cocher : options actives', b.ev(
        "!document.querySelector('dialog.pl-dlg[open] form').elements"
        ".lead.disabled"))
    fill(b, dlg_sel('select[name="lead"]'), '5')
    b.shot('rappels-3-reglage')
    click(b, dlg_sel('button[type="submit"]'))
    b.wait(0.5)
    cfg = b.ev("JSON.parse(localStorage.getItem('justdo-plan-remind')||'null')")
    r.check('reglage enregistre sur l\'appareil', cfg == {
        'on': True, 'lead': 5, 'kinds': {'prod': True, 'sport': True,
                                          'task': True, 'school': False,
                                          'other': False}}, cfg)
    r.check('autorisation demandee une fois', b.ev(
        "localStorage.getItem('__asked')") == '1')
    r.check('message « Rappels actives »',
            'Rappels activés' in text(b, '.pl-toast'))
    r.check('bouton « Rappels » allume', b.ev(
        "document.querySelector('#plan-view [data-act=\"remind\"]')"
        ".classList.contains('on')"))
    r.check('pas dans la synchro (reglage de l\'appareil)', b.ev(
        "localStorage.getItem('justdo-plan-remind') !== null") and 'justdo-plan'
        '-remind' not in open(os.path.join(ROOT, 'compte.js'), encoding='utf-8').read())
    r.check('rappel affiche dans l\'appli',
            b.until("!!document.querySelector('.pl-toast.pl-toast-rem')", 5))
    tt = rem_toast()
    r.check('... Revisions maths, +2 autres', 'Révisions maths' in tt and
            '(+2 autres rappels)' in tt, tt)
    r.check('... avec « Lancer un Pomodoro »', 'Lancer un Pomodoro' in tt)
    log = b.ev("Object.keys(JSON.parse(localStorage.getItem("
               "'justdo-plan-remind-log')||'{}')).map(function(x){"
               "return x.split('|')[1];}).sort()")
    r.check('rappels donnes : maths, footing (5 min avant), expose', log == [
        's-foot', 's-maths', 't-expo'], log)
    b.wait(0.6)  # fin de l'apparition du message
    b.shot('rappels-4-message')
    click(b, '.pl-toast.pl-toast-rem button')
    b.wait(0.6)
    r.check('bouton du message : ouvre le Pomodoro', shown('pomo-view'))
    plan_view()
    b.ev("document.querySelectorAll('.pl-toast').forEach(function(e){"
         "e.remove();});document.dispatchEvent(new Event('visibilitychange'));"
         "true")
    b.wait(0.8)
    r.check('pas de rappel en double', not has(b, '.pl-toast.pl-toast-rem'))
    reload_plan()
    b.wait(1.5)
    r.check('ni apres un rechargement', not has(b, '.pl-toast.pl-toast-rem'))

    print('[Onglet cache, sans notification]')
    b.ev("localStorage.setItem('__hidden','1');"
         "var p=JSON.parse(localStorage.getItem('justdo-discipline-plan'));"
         "p.overrides[%s]={skip:[],add:[{id:'o-cache',type:'sport',"
         "title:'Corde a sauter',start:900,end:915}]};"
         "localStorage.setItem('justdo-discipline-plan',JSON.stringify(p));"
         "true" % J(day))
    reload_plan()
    b.wait(1.5)
    r.check('onglet cache : rappel garde pour plus tard', not has(
        b, '.pl-toast.pl-toast-rem') and 'o-cache' in b.ev(
        "localStorage.getItem('justdo-plan-remind-log')||''"))
    b.ev("localStorage.removeItem('__hidden');"
         "document.dispatchEvent(new Event('visibilitychange'));true")
    b.wait(0.6)
    r.check('retour sur l\'appli : le rappel s\'affiche',
            'Corde a sauter' in rem_toast(), rem_toast())
    b.ev("document.querySelectorAll('.pl-toast').forEach(function(e){"
         "e.remove();});true")

    print('[Notifications]')
    b.ev("localStorage.setItem('__perm','granted');"
         "localStorage.setItem('__blur','1');"
         "sessionStorage.removeItem('__notifs');"
         "var p=JSON.parse(localStorage.getItem('justdo-discipline-plan'));"
         "p.overrides[%s]={skip:[],add:[{id:'o-dev',type:'prod',"
         "title:'Devoir de physique',start:900,end:930}]};"
         "localStorage.setItem('justdo-discipline-plan',JSON.stringify(p));"
         "true" % J(day))
    reload_plan()
    b.until("JSON.parse(sessionStorage.getItem('__notifs')||'[]').length", 5)
    ns = notifs()
    r.check('appli en arriere-plan : une notification', len(ns) == 1 and
            ns[0]['title'] == 'Devoir de physique', ns)
    n0 = ns[0] if ns else {}
    r.check('... « C\'est l\'heure · 15:00 → 15:30 »',
            n0.get('body') == "C'est l'heure · 15:00 → 15:30", n0.get('body'))
    r.check('... par le service worker, bouton « Lancer un Pomodoro »',
            n0.get('kind') == 'sw' and n0.get('actions') == ['pomo'] and
            (n0.get('data') or {}).get('justdo') == 'plan', n0)
    r.check('pas de message dans l\'appli en plus',
            not has(b, '.pl-toast.pl-toast-rem'))
    b.ev("navigator.serviceWorker.dispatchEvent(new MessageEvent('message',"
         "{data:{type:'justdo-notif',kind:'plan',action:'pomo'}}));true")
    b.wait(0.6)
    r.check('clic sur « Lancer un Pomodoro » : Pomodoro ouvert',
            shown('pomo-view'))
    b.ev("navigator.serviceWorker.dispatchEvent(new MessageEvent('message',"
         "{data:{type:'justdo-notif',kind:'plan',action:''}}));true")
    b.wait(0.6)
    r.check('clic sur la notification : planning ouvert', shown('plan-view'))
    sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf-8').read()
    r.check('sw.js transmet le clic a la page',
            "c.postMessage(msg)" in sw and "action: e.action || ''" in sw)
    b.ev("localStorage.removeItem('__blur');true")
    open_remind()
    click(b, dlg_sel('[data-x="test"]'))
    b.wait(0.5)
    r.check('« Essayer » : notification d\'exemple',
            'Notification envoyée' in text(b, dlg_sel('.pl-rem-test')) and
            any(x['title'] == 'Exemple de rappel' for x in notifs()))
    b.key('Escape', 'Escape', 27)
    b.wait(0.3)
    b.ev("localStorage.setItem('__perm','denied');true")
    open_remind()
    click(b, dlg_sel('[data-x="test"]'))
    b.wait(0.4)
    r.check('notifications bloquees : explication',
            'Pas de notification possible' in text(b, dlg_sel('.pl-rem-test'))
            and 'bloquées' in text(b, dlg_sel('.pl-rem-note[data-perm]')))
    b.ev("(function(){var f=document.querySelector('dialog.pl-dlg[open] form');"
         "f.elements.on.click();return true;})()")
    click(b, dlg_sel('button[type="submit"]'))
    b.wait(0.4)
    r.check('desactiver : message et bouton eteint',
            'Rappels désactivés' in text(b, '.pl-toast') and not b.ev(
                "document.querySelector('#plan-view [data-act=\"remind\"]')"
                ".classList.contains('on')"))
    b.ev("localStorage.removeItem('justdo-plan-remind-log');"
         "localStorage.setItem('__perm','granted');"
         "localStorage.setItem('__blur','1');"
         "sessionStorage.removeItem('__notifs');true")
    reload_plan()
    b.wait(1.5)
    r.check('desactives : plus aucun rappel', not notifs() and
            not has(b, '.pl-toast.pl-toast-rem'))

    print('[Telephone]')
    b.ev("localStorage.removeItem('__blur');true")
    b.mobile(390, 844)
    reload_plan()
    r.check('rien ne depasse en largeur', b.ev(
        "document.documentElement.scrollWidth") <= 390)
    r.check('bouton Pomodoro dans l\'ecran', b.ev(
        "(function(){var e=document.querySelector('#plan-view .pl-nowpomo');"
        "if(!e) return false;var x=e.getBoundingClientRect();"
        "return x.left>=0 && x.right<=390 && x.height>=44;})()"))
    b.ev('window.scrollTo(0,0);true')
    b.wait(0.4)
    b.shot('rappels-5-telephone')
    open_remind()
    b.wait(0.4)
    b.shot('rappels-6-reglage-telephone')
    b.key('Escape', 'Escape', 27)
    b.wait(0.3)

    print('[Anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');true")
    reload_plan()
    r.check('EN : « Reminders » et « Pomodoro running »',
            'Reminders' in text(b, '#plan-view [data-act="remind"]') and
            'Pomodoro running' in text(b, '#plan-view .pl-nowpomo'))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
