# Motiver ou feliciter un ami par une notification (motiver.js), avec le faux
# serveur : la liste, un seul ou tous, ce que le serveur repond, les pannes, le
# reglage, et le texte de la notification (push-rappels). Les vraies regles du
# serveur sont dans t_motiver_sql.py.
# La page croit etre le jeudi 7 janvier 2027 a 15:00.
import json
import os
import sys
from cdp import Report
from outils import J, ROOT, SB_URL, has, sb_calls
from outils_appli import Appli, errs, met

r = Report()
SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1', 'pseudo': 'Testeur', 'is_premium': False,
           'user': {'id': 'u-test', 'email': 'test@example.invalid'}, 'sb': SB_URL}
COPIE = """Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
  writeText:function(t){window.__clip=t;return Promise.resolve();}}});"""
SEM = {'u-lina': {'days': 15}, 'u-max': {'days': 1}, 'u-zoe': {'days': 2}}
D = '.mo-dlg '


def ami(cle, nom):
    return {'user_id': 'u-' + cle, 'pseudo': nom, 'rank_id': 1, 'points': 500, 'streak': 1, 'updated_at': '2027-01-07T12:00:00Z'}


AMIS = [ami('lina', 'Lina'), ami('max', 'Max'), ami('zoe', 'Zoé')]


def appli(amis=AMIS, sem=SEM, nudge=None, faux=None, vue='board', **k):
    ex = met(auth_session=SESSION) + (
        "localStorage.setItem('justdo-lb-tab','friends');localStorage.setItem('__friends',%s);localStorage.setItem('__weeks',%s);"
        "localStorage.setItem('__nudge',%s);" % tuple(J(J(x)) for x in (amis, sem, nudge or {})))
    if faux:
        ex += "localStorage.setItem('__sbmock',%s);" % J(J(faux))
    a = Appli(extra=ex, depart=(2027, 1, 7, 15, 0), avant=(COPIE,), **k)
    a.b.until("JSON.parse(sessionStorage.getItem('__sb')||'[]').some(x=>x.path.indexOf('fr_week')>0)", 5)
    a.b.wait(0.3)
    a.va(vue)
    a.b.wait(0.5)
    return a


def ouvre(a):
    a.clic('.am-w [data-am="push"]', 0.5)


def liste(a):
    """(nom, etat, bouton)"""
    return [tuple(x) for x in a.b.ev(
        "Array.from(document.querySelectorAll('.mo-l li')).map(x=>[x.querySelector('b').textContent,"
        "x.querySelector('small').textContent,(x.querySelector('button')||{}).textContent||''])")]


def demandes(a):
    return [json.loads(c['body'])['p_to'] for c in sb_calls(a.b) if c['path'].endswith('/fr_nudge')]


PAS, FAIT, PARTI = 'Pas encore fait aujourd\'hui', 'A fait sa journée', 'Notification envoyée'

print('[La liste]')
with appli() as a:
    ouvre(a)
    r.check('ceux qui n\'ont pas fini d\'abord, chacun son bouton', liste(a) == [
        ('Max', PAS, 'Motiver'), ('Zoé', PAS, 'Motiver'), ('Lina', FAIT, 'Féliciter')], liste(a))
    r.check('rien n\'est parti en ouvrant', demandes(a) == [])
    a.b.shot('motiver-pc')
    a.clic(D + '[data-to="u-lina"]', 0.5)
    r.check('un seul : lui seulement', demandes(a) == [['u-lina']] and liste(a)[2] == ('Lina', PARTI, ''), liste(a))
    a.clic(D + '[data-mo="all"]', 0.5)
    r.check('tous : ceux qui n\'ont pas fini, pas Lina', demandes(a)[1:] == [['u-max', 'u-zoe']] and
            [x[1] for x in liste(a)] == [PARTI] * 3 and not has(a.b, D + '[data-mo="all"]'), [demandes(a), liste(a)])
    r.check('le clavier reste dans la fenetre', a.b.ev("document.querySelector('.mo-dlg').contains(document.activeElement)"))
    a.clic(D + '[data-mo="close"]', 0.3)
    ouvre(a)
    r.check('rouvert : on ne peut pas recommencer aujourd\'hui', [x[2] for x in liste(a)] == [''] * 3)
    a.clic(D + '[data-mo="close"]', 0.3)
    a.passe(86400)
    a.recharge()
    a.va('board')
    a.b.wait(0.5)
    ouvre(a)
    r.check('le lendemain, oui', len(liste(a)) == 3 and all(x[2] for x in liste(a)), liste(a))

print('[Ce que repond le serveur]')
with appli(amis=AMIS + [ami('tom', 'Tom'), ami('sam', '<b>Sam')], nudge={
        'u-max': 'off', 'u-zoe': 'night', 'u-tom': 'already', 'u-sam': 'gone'}) as a:
    ouvre(a)
    a.clic(D + '[data-mo="all"]', 0.5)
    x = {n: e for n, e, _ in liste(a)}
    r.check('chaque reponse est dite clairement', x == {
        'Max': 'Ne reçoit pas de notification : envoie-lui le message', 'Zoé': 'Pas de notification entre 22 h et 8 h',
        'Tom': 'Notification déjà envoyée aujourd\'hui', '<b>Sam': 'N\'est plus dans tes amis', 'Lina': FAIT}, x)
    a.b.shot('motiver-pc-reponses')
    a.clic(D + '[data-mo="copy"]', 0.4)
    r.check('le message a copier est toujours la', 'Just do' in (a.b.ev('window.__clip') or '') and not has(a.b, '.mo-dlg[open]'))
    ouvre(a)
    x = {n: b for n, _, b in liste(a)}
    r.check('nuit ou sans rappels : on peut reessayer plus tard, pas pour Tom', x['Zoé'] and x['Max'] and not x['Tom'], x)

print('[Pannes]')
with appli(faux={'nudge': 'down'}) as a:
    ouvre(a)
    a.clic(D + '[data-to="u-max"]', 0.5)
    r.check('serveur en panne : on le dit, le bouton revient', 'réessaie' in a.t(D + '.lb-err') and liste(a)[0][2] == 'Motiver',
            a.t(D + '.lb-err'))
with appli(faux={'nudge': 'off'}) as a:
    ouvre(a)
    a.clic(D + '[data-to="u-max"]', 0.5)
    r.check('serveur pas encore a jour : le message d\'avant', a.message('copié') and a.b.ev('window.__clip') and
            not has(a.b, '.mo-dlg[open]'))

print('[Compte]')
with appli() as a:
    ouvre(a)
    a.clic(D + '[data-to="u-max"]', 0.5)
    a.clic(D + '[data-mo="close"]', 0.3)
    a.b.ev("JustDoAmis.forget();true")
    r.check('deconnexion : rien ne reste sur l\'appareil', a.lit('motiver') is None)

print('[Reglage]')
ON = "localStorage.setItem('justdo-notif',JSON.stringify({on:true,endpoint:'https://fcm.googleapis.com/fcm/send/x'}));"
for faux, montre in ((None, True), ({'nudge': 'off'}, False)):
    with appli(faux=faux, vue='home') as a:
        a.b.ev(ON + 'true')
        a.va('settings')
        a.b.wait(0.6)
        vu = a.b.ev("(()=>{const e=document.querySelector('#nt-ami');return !!e&&e.getBoundingClientRect().height>0;})()")
        r.check('« Mes amis peuvent me motiver » : %s' % ('visible' if montre else 'cache si le serveur ne connait pas'), vu == montre)
        if montre:
            a.b.ev("(()=>{const e=document.querySelector('#nt-ami');e.value='';e.dispatchEvent(new Event('change'));})();true")
            a.b.wait(0.4)
            a.va('home')
            a.va('settings')
            a.b.wait(0.6)
            r.check('« Non » est garde', a.b.ev("document.querySelector('#nt-ami').value") == '')
            a.b.ev("document.querySelector('#nt-ami').scrollIntoView({block:'center'});true")
            a.b.shot('motiver-reglage')
            a.b.ev("localStorage.setItem('__sbmock',JSON.stringify({nudge:'down'}));var e=document.querySelector('#nt-ami');"
                   "e.value='1';e.dispatchEvent(new Event('change'));true")
            a.b.wait(0.4)
            r.check('panne : le reglage revient, et on le dit', a.b.ev("document.querySelector('#nt-ami').value") == '' and
                    'pas enregistré' in a.t('#settings-view .nt-msg'), a.t('#settings-view .nt-msg'))

print('[La notification]')
src = open(os.path.join(ROOT, 'supabase', 'functions', 'push-rappels', 'index.ts'), encoding='utf-8').read()
cas = src[src.index('    case "ami": {'):src.index('    case "test":')]
with appli(vue='home') as a:
    def texte(**k):
        return a.b.ev("(function(r){const en=r.lang==='en',base={};switch(r.kind){%s}})(%s)" % (
            cas, J(dict({'kind': 'ami', 'lang': 'fr', 'type': 'go', 'title': 'Max', 'key': 'u1'}, **k))))
    x, y, z = texte(), texte(type='bravo'), texte(title='', lang='en')
    r.check('motiver, feliciter, sans pseudo et en anglais', x['title'] == 'Max pense à toi' and y['title'] == 'Max te félicite !'
            and z['title'] == 'A friend is thinking of you' and x['body'] and x['tag'] != texte(key='u2')['tag'], [x, y, z])

for lang in ('fr', 'en'):
    print('[Telephone, %s]' % lang)
    dix = [ami('x%d' % i, n) for i, n in enumerate(['Un pseudo vraiment tres long pour bien voir'] + ['Ami %d' % i for i in range(11)])]
    for w, h in ((390, 844), (320, 568)):
        with appli(amis=dix, sem={}, nudge={'u-x0': 'off'}, lang=lang, tel=(w, h)) as a:
            ouvre(a)
            a.clic(D + '[data-to="u-x0"]', 0.5)
            x = a.b.ev("(()=>{const d=document.querySelector('.mo-dlg'),q=e=>e.getBoundingClientRect();return {"
                       "large:[...d.querySelectorAll('*')].filter(e=>q(e).right>innerWidth+1||q(e).left<-1).length,"
                       "petits:[...d.querySelectorAll('button')].filter(e=>q(e).height<44).length,"
                       "bas:q(d.querySelector('[data-mo=close]')).bottom<=innerHeight,haut:q(d).top>=0};})()")
            r.check('%d : rien ne depasse, boutons assez grands et visibles' % w, x == {
                'large': 0, 'petits': 0, 'bas': True, 'haut': True}, x)
            a.b.shot('motiver-tel-%d-%s' % (w, lang))

b = type('Fin', (), {'errors': errs})()
sys.exit(1 if r.end(b) else 0)
