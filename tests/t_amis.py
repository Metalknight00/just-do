# Classement entre amis (onglet « Amis » du Classement), avec le faux
# serveur Supabase de outils.MOCK_JS : code ami, lien d'invitation,
# ajouter / retirer un ami, changer de code. Rien ne part vers le vrai
# serveur. Codes connus du faux serveur : LNA2RT7K (Lina), MAX4PQ9Z (Max).
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, SB_URL, mock_supabase, sb_calls, click, has, text,
                    fill, vis, start)

SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}

# Presse-papiers et partage notes au lieu d'etre utilises
SHIM = r"""
(function () {
  try {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: function (t) { window.__clip = t; return Promise.resolve(); } } });
  } catch (e) { /* ignore */ }
  try {
    Object.defineProperty(navigator, 'share', { configurable: true,
      value: function (d) { window.__share = d; return Promise.resolve(); } });
  } catch (e) { /* ignore */ }
})();
"""

r = Report()
b = Browser(1280, 900)


def calls(name):
    return [c for c in sb_calls(b) if c['path'] == '/rest/v1/rpc/' + name]


def names():
    return b.ev("[...document.querySelectorAll('#board-view .fr-list .lb-name')]"
                ".map(function(e){return e.textContent;})")


def msg():
    return text(b, '#board-view .lb-msg') or text(b, '#board-view .fr-err')


def add(code):
    fill(b, '#board-view .fr-in', code)
    b.ev("document.querySelector('#board-view .fr-add').requestSubmit();true")
    b.wait(0.8)


try:
    mock_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': SHIM})

    print('[Sans compte]')
    start(b)
    b.ev("setView('board');true")
    b.wait(0.6)
    r.check('deux onglets : Tout le monde / Amis', b.ev(
        "[...document.querySelectorAll('#board-view .lb-tab')].map(function(e)"
        "{return e.dataset.tab;}).join(',')") == 'all,friends')
    click(b, '#board-view [data-tab="friends"]')
    b.wait(0.5)
    r.check('Amis sans compte : invitation a se connecter',
            has(b, '#board-view [data-lb="acc"]') and
            'Avec un compte' in text(b, '#board-view .fr-pitch'))
    r.check('aucun appel au serveur sans compte', not [
        c for c in sb_calls(b) if '/rpc/fr_' in c['path']])

    print('[Lien d\'invitation, pas encore connecte]')
    b.goto(URL + '?ami=lna2-rt7k')
    ok = b.until("!document.getElementById('board-view').classList.contains('hidden')", 10)
    r.check('le lien ouvre le classement des amis', ok and has(
        b, '#board-view .lb-tab.on[data-tab="friends"]'))
    r.check('adresse nettoyee (plus de ?ami=)', 'ami=' not in b.ev("location.href"))
    r.check('code garde pour plus tard',
            b.ev("localStorage.getItem('justdo-ami-pending')") == 'LNA2RT7K')
    r.check('« connecte-toi pour l\'ajouter »', 'LNA2-RT7K' in text(b, '#board-view .fr-ban'),
            text(b, '#board-view .fr-ban'))

    print('[Connecte : l\'invitation en attente]')
    b.ev("localStorage.setItem('justdo-auth-session',%s);true" % J(J(SESSION)))
    b.reload()
    ok = b.until("!!document.querySelector('#board-view [data-lb=\"inv-ok\"]')", 10)
    r.check('apres connexion : on propose d\'ajouter l\'ami', ok)
    ok = b.until("(document.querySelector('#board-view .fr-code-v')||{}).textContent"
                 "==='K7PM-Q2XD'", 6)
    r.check('mon code ami s\'affiche (K7PM-Q2XD)', ok, text(b, '#board-view .fr-code-v'))
    post = calls('fr_post')
    body = json.loads(post[-1]['body']) if post else {}
    r.check('mon score est envoye (fr_post, avec la session)', post and
            post[-1]['auth'] == 'Bearer AT1' and
            sorted(body) == ['p_points', 'p_rank', 'p_streak'], body)
    b.shot('am-01-invitation')
    click(b, '#board-view [data-lb="inv-ok"]')
    ok = b.until("[...document.querySelectorAll('#board-view .fr-list .lb-name')]"
                 ".some(function(e){return e.textContent==='Lina';})", 6)
    r.check('Lina ajoutee', ok, names())
    add_calls = calls('fr_add')
    r.check('ajout avec le code du lien', add_calls and json.loads(
        add_calls[-1]['body']).get('p_code') == 'LNA2RT7K')
    r.check('message « Lina est maintenant dans tes amis »', 'Lina' in msg(), msg())
    r.check('invitation traitee', b.ev("localStorage.getItem('justdo-ami-pending')") is None
            and not has(b, '#board-view [data-lb="inv-ok"]'))
    r.check('du plus de points au moins (Lina 1800 pts devant moi)',
            names()[:1] == ['Lina'], names())

    print('[Partager, copier]')
    b.ev("window.__share=null;window.__clip=null;true")
    click(b, '#board-view [data-lb="share"]')
    b.wait(0.4)
    sh = b.ev("window.__clip") or ''
    r.check('sur PC, le lien ?ami=K7PMQ2XD est copie, sans fenetre de partage', sh.endswith(
        '?ami=K7PMQ2XD') and b.ev("window.__share") is None, sh)
    r.check('le code est dans le message', 'K7PM-Q2XD' in sh)
    click(b, '#board-view [data-lb="copy"]')
    b.wait(0.4)
    r.check('copier le code', b.ev("window.__clip") == 'K7PM-Q2XD', b.ev("window.__clip"))

    print('[Ajouter par code]')
    n0 = len(calls('fr_add'))
    add('abc')
    r.check('code trop court : message, sans appel au serveur',
            'caractères' in msg() and len(calls('fr_add')) == n0, msg())
    add('k7pm-q2xd')
    r.check('son propre code : refuse', 'propre code' in msg(), msg())
    add('ZZZZ-ZZZZ')
    r.check('code inconnu : message clair', 'ne correspond à personne' in msg(), msg())
    r.check('le code tape reste dans le champ apres une erreur',
            b.ev("document.querySelector('#board-view .fr-in').value") == 'ZZZZ-ZZZZ')
    add('max4 pq9z')
    ok = b.until("[...document.querySelectorAll('#board-view .fr-list .lb-name')]"
                 ".some(function(e){return e.textContent==='Max';})", 6)
    r.check('Max ajoute (minuscules et espace acceptes)', ok, names())
    r.check('champ vide apres l\'ajout',
            b.ev("document.querySelector('#board-view .fr-in').value") == '')
    r.check('Max sans score : « pas encore de score »', 'pas encore de score' in b.ev(
        "[...document.querySelectorAll('#board-view .fr-list .lb-row')].map(function(e)"
        "{return e.textContent;}).join('|')"))
    r.check('compteur : 2 amis', text(b, '#board-view .lb-count') == '2 amis',
            text(b, '#board-view .lb-count'))
    r.check('pas de bouton « retirer » sur ma ligne',
            not has(b, '#board-view .lb-row.me [data-lb="unfriend"]'))
    b.shot('am-02-amis')

    print('[Retirer un ami, changer de code]')
    click(b, '#board-view [data-lb="unfriend"][data-name="Lina"]')
    b.wait(0.4)
    r.check('confirmation avant de retirer', 'Lina' in text(b, 'dialog[open] h3'))
    click(b, 'dialog[open] [data-go]')
    ok = b.until("![...document.querySelectorAll('#board-view .fr-list .lb-name')]"
                 ".some(function(e){return e.textContent==='Lina';})", 6)
    rm = calls('fr_remove')
    r.check('Lina retiree (fr_remove)', ok and rm and json.loads(
        rm[-1]['body']).get('p_user') == 'u-lina', names())
    click(b, '#board-view [data-lb="newcode"]')
    b.wait(0.4)
    click(b, 'dialog[open] [data-go]')
    ok = b.until("(document.querySelector('#board-view .fr-code-v')||{}).textContent"
                 "==='W8RT-3HQZ'", 6)
    r.check('nouveau code affiche', ok, text(b, '#board-view .fr-code-v'))
    r.check('nouveau code : les amis restent', 'Max' in names(), names())

    print('[Onglets]')
    b.reload()
    b.wait(1.2)
    b.ev("setView('board');true")
    b.wait(0.8)
    r.check('l\'onglet Amis reste choisi', has(b, '#board-view .lb-tab.on[data-tab="friends"]'))
    click(b, '#board-view [data-tab="all"]')
    b.wait(0.8)
    r.check('retour a « Tout le monde »', has(b, '#board-view [data-lb="post"]') and
            b.ev("localStorage.getItem('justdo-lb-tab')") == 'all')

    print('[Telephone]')
    b.mobile(390, 844)
    b.reload()
    b.wait(1.2)
    b.ev("setView('board');true")
    b.wait(0.4)
    click(b, '#board-view [data-tab="friends"]')
    b.wait(1.0)
    over = b.ev("document.documentElement.scrollWidth > innerWidth")
    r.check('amis sur telephone : pas de defilement horizontal', not over)
    b.shot('am-03-telephone')

    print('[Anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');true")
    b.reload()
    b.wait(1.2)
    b.ev("setView('board');true")
    b.wait(0.8)
    r.check('onglet « Friends »', text(b, '#board-view [data-tab="friends"]') == 'Friends')
    r.check('code ami en anglais', text(b, '#board-view .fr-code small').lower() ==
            'your friend code', text(b, '#board-view .fr-code small'))
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
