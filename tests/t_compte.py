# Compte : « mot de passe oublie », retour du lien recu par e-mail,
# suppression du compte. Supabase est simule dans la page (outils.MOCK_JS) :
# aucune requete ne part vers un vrai serveur, aucun vrai compte.
import json
import sys
from urllib.parse import quote
from cdp import Browser, Report
from outils import (URL, J, mock_supabase, sb_calls, click, has, text,
                    fill, start)

r = Report()
b = Browser(1280, 900)


def dlg():
    return text(b, '#acc-dlg')


def msg():
    return text(b, '#acc-dlg .acc-msg')


try:
    mock_supabase(b)
    start(b, extra="localStorage.setItem('justdo-data', JSON.stringify("
                   "{sleep:{'2026-12-01':{h:8,ts:1}}}))")

    print('[Mot de passe oublie]')
    click(b, '#acc-chip')
    b.wait(0.3)
    click(b, '#acc-dlg [data-amode="login"]')
    b.wait(0.2)
    r.check('lien « Mot de passe oublie ? » en mode connexion',
            has(b, '#acc-forgot') and 'Mot de passe oublié' in dlg())
    fill(b, '#acc-email', 'moi@example.invalid')
    click(b, '#acc-forgot')
    b.wait(0.2)
    r.check('ecran « recevoir le lien », adresse reprise',
            has(b, '#acc-reset-send') and b.ev(
                "document.getElementById('acc-reset-email').value") ==
            'moi@example.invalid')
    b.shot('compte-1-oubli')
    fill(b, '#acc-reset-email', 'pas-une-adresse')
    click(b, '#acc-reset-send')
    b.wait(0.2)
    r.check('adresse invalide refusee', 'adresse e-mail valide' in msg(),
            msg())
    r.check('... sans rien envoyer', not any(
        c['path'].startswith('/auth/v1/recover') for c in sb_calls(b)))
    fill(b, '#acc-reset-email', 'moi@example.invalid')
    click(b, '#acc-reset-send')
    b.wait(0.4)
    r.check('demande envoyee : message de confirmation',
            'un e-mail vient de partir' in msg(), msg())
    rec = [c for c in sb_calls(b) if c['path'].startswith('/auth/v1/recover')]
    r.check('appel /auth/v1/recover avec retour vers le site', len(rec) == 1
            and 'redirect_to=' + quote(URL, safe='') in rec[0]['path']
            and json.loads(rec[0]['body']) == {'email': 'moi@example.invalid'},
            rec[0]['path'] if rec else rec)
    b.ev("localStorage.setItem('__sbmock', JSON.stringify({recover:429}));true")
    click(b, '#acc-reset-send')
    b.wait(0.4)
    r.check('trop de demandes : message clair', 'dans une heure' in msg(),
            msg())
    b.ev("localStorage.setItem('__sbmock', JSON.stringify({recover:500}));true")
    click(b, '#acc-reset-send')
    b.wait(0.4)
    r.check('e-mail impossible a envoyer : message clair',
            "n'a pas pu être envoyé" in msg(), msg())
    click(b, '#acc-reset-back')
    b.wait(0.2)
    r.check('retour a la connexion', has(b, '#acc-submit') and
            has(b, '#acc-forgot'))

    print('[Retour du lien recu par e-mail]')
    b.ev("localStorage.removeItem('__sbmock');"
         "sessionStorage.removeItem('__sb');true")
    # vraie ouverture de page (comme un lien recu par e-mail), pas un
    # simple changement de # dans la page deja ouverte
    b.goto('about:blank')
    b.goto(URL + '#access_token=AT-REC&expires_at=9999999999&expires_in=3600'
           '&refresh_token=RT-REC&token_type=bearer&type=recovery')
    b.wait(0.8)
    r.check('fenetre « nouveau mot de passe » ouverte', b.ev(
        "!!document.querySelector('#acc-dlg[open] #acc-np1')"))
    r.check('jeton efface de l\'adresse', 'access_token' not in b.ev(
        "location.href"))
    calls = sb_calls(b)
    r.check('pas de synchro avant le nouveau mot de passe', not any(
        c['path'].startswith('/rest/v1/profiles') for c in calls),
        [c['path'][:40] for c in calls])
    b.shot('compte-2-nouveau-mdp')
    b.reload()
    b.wait(0.8)
    r.check('rechargement : la fenetre revient', b.ev(
        "!!document.querySelector('#acc-dlg[open] #acc-np1')"))
    fill(b, '#acc-np1', 'abc')
    fill(b, '#acc-np2', 'abc')
    click(b, '#acc-np-save')
    b.wait(0.2)
    r.check('mot de passe trop court refuse', '6 caractères' in msg(), msg())
    fill(b, '#acc-np1', 'nouveau-mdp-1')
    fill(b, '#acc-np2', 'nouveau-mdp-2')
    click(b, '#acc-np-save')
    b.wait(0.2)
    r.check('mots de passe differents refuses', 'pas identiques' in msg(),
            msg())
    b.ev("localStorage.setItem('__sbmock', JSON.stringify({put:'same'}));true")
    fill(b, '#acc-np1', 'nouveau-mdp-1')
    fill(b, '#acc-np2', 'nouveau-mdp-1')
    click(b, '#acc-np-save')
    b.wait(0.4)
    r.check('meme mot de passe qu\'avant : message clair',
            'déjà ton mot de passe' in msg(), msg())
    fill(b, '#acc-np1', 'nouveau-mdp-1')
    fill(b, '#acc-np2', 'nouveau-mdp-1')
    click(b, '#acc-np-save')
    b.wait(1.0)
    r.check('mot de passe change, connecte', 'Mot de passe changé' in msg(),
            msg())
    puts = [c for c in sb_calls(b) if c['m'] == 'PUT']
    r.check('appel PUT /auth/v1/user avec le jeton du lien',
            puts and puts[-1]['path'] == '/auth/v1/user' and
            puts[-1]['auth'] == 'Bearer AT-REC' and
            json.loads(puts[-1]['body']) == {'password': 'nouveau-mdp-1'})
    r.check('synchro lancee ensuite', any(
        c['path'].startswith('/rest/v1/profiles?on_conflict')
        for c in sb_calls(b)))
    r.check('etat « nouveau mot de passe » efface', b.ev(
        "sessionStorage.getItem('justdo-pw-reset')") is None)
    r.check('pastille du compte connectee', b.ev(
        "document.getElementById('acc-chip').classList.contains('online')"))

    print('[Lien expire]')
    b.ev("localStorage.removeItem('justdo-auth-session');true")
    b.goto('about:blank')
    b.goto(URL + '#error=access_denied&error_code=otp_expired'
           '&error_description=Email+link+is+invalid+or+has+expired')
    b.wait(0.8)
    r.check('message « lien invalide ou expire »',
            'invalide ou a expiré' in msg(), msg())
    r.check('... avec le lien « Mot de passe oublie ? »', has(b, '#acc-forgot'))
    b.shot('compte-3-lien-expire')

    print('[Supprimer son compte]')
    b.ev("var d=document.getElementById('acc-dlg'); if(d&&d.open) d.close();"
         "true")
    click(b, '#acc-chip')
    b.wait(0.3)
    click(b, '#acc-dlg [data-amode="login"]')
    fill(b, '#acc-email', 'test@example.invalid')
    fill(b, '#acc-pass', 'mdp-de-test')
    b.ev("window.__avant=1;true")
    click(b, '#acc-submit')
    # connexion, puis la page se recharge (plus lent si l'ordinateur travaille)
    r.check('la page se recharge avec le compte', b.until(
        "!window.__avant && document.readyState==='complete' && "
        "!!document.getElementById('acc-chip') && "
        "!!localStorage.getItem('justdo-auth-session')", 15))
    b.wait(0.8)
    r.check('connecte (simulation)', b.ev(
        "!!localStorage.getItem('justdo-auth-session')"))
    click(b, '#acc-chip')
    b.wait(0.3)
    r.check('bouton « Supprimer mon compte »', has(b, '#acc-del') and
            'Supprimer mon compte' in dlg())
    click(b, '#acc-del')
    b.wait(0.2)
    r.check('confirmation : avertissement et bouton bloque',
            'définitivement' in dlg() and b.ev(
                "document.getElementById('acc-del-yes').disabled"))
    b.shot('compte-4-suppression')
    fill(b, '#acc-del-in', 'suppr')
    r.check('mot incomplet : toujours bloque', b.ev(
        "document.getElementById('acc-del-yes').disabled"))
    click(b, '#acc-del-no')
    b.wait(0.2)
    r.check('Annuler : rien supprime', not has(b, '#acc-del-in') and not any(
        'delete_my_account' in c['path'] for c in sb_calls(b)))
    click(b, '#acc-del')
    b.wait(0.2)
    b.ev("localStorage.setItem('__sbmock', JSON.stringify({del:500}));true")
    fill(b, '#acc-del-in', 'supprimer')
    r.check('mot tape (minuscules acceptees) : bouton actif', not b.ev(
        "document.getElementById('acc-del-yes').disabled"))
    click(b, '#acc-del-yes')
    b.wait(0.5)
    r.check('erreur du serveur : message, toujours connecte',
            'refusé' in msg() and b.ev(
                "!!localStorage.getItem('justdo-auth-session')"), msg())
    b.ev("localStorage.removeItem('__sbmock');true")
    fill(b, '#acc-del-in', 'SUPPRIMER')
    t0 = b.ev("Date.now()")
    click(b, '#acc-del-yes')
    b.wait(0.6)
    r.check('compte supprime : message', 'a été supprimé' in msg(), msg())
    rpc = [c for c in sb_calls(b)
           if c['path'] == '/rest/v1/rpc/delete_my_account']
    r.check('appel delete_my_account avec le jeton', rpc and
            rpc[-1]['m'] == 'POST' and rpc[-1]['auth'] == 'Bearer AT1')
    r.check('deconnecte sur cet appareil', not b.ev(
        "localStorage.getItem('justdo-auth-session')") and not b.ev(
        "document.getElementById('acc-chip').classList.contains('online')"))
    r.check('donnees de l\'appareil gardees', b.ev(
        "JSON.parse(localStorage.getItem('justdo-data')||'{}').sleep"
        "['2026-12-01'].h") == 8)
    # une saisie apres la suppression ne doit rien renvoyer au cloud
    b.ev("store.set('justdo-cfg', {ts: Date.now()});true")
    b.wait(2.5)
    after = [c for c in sb_calls(b) if c['t'] >= t0 and
             c['path'].startswith('/rest/v1/profiles')]
    r.check('aucune copie renvoyee apres la suppression', not after,
            [c['path'][:40] for c in after])
    b.shot('compte-5-supprime')

    print('[Anglais]')
    b.ev("localStorage.setItem('justdo-lang','en');true")
    b.reload()
    b.wait(0.8)
    click(b, '#acc-chip')
    b.wait(0.3)
    click(b, '#acc-dlg [data-amode="login"]')
    b.wait(0.2)
    r.check('EN : « Forgot your password? »', 'Forgot your password?' in dlg())
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
