# Deux appareils ouverts en meme temps (v1.8.0) : en revenant sur l'appli, ce
# que l'autre appareil a envoye arrive sans recharger la page ; rien n'est
# touche pendant une saisie ; ce qui change ici part tout seul ; et les deux
# appareils ne se renvoient pas la meme copie sans fin.
import copy
import json
import sys
from cdp import Browser, Report
from outils import (URL, J, SB_URL, click, fill, has, mock_supabase, sb_calls,
                    start, text)

SESSION = {'access_token': 'AT1', 'refresh_token': 'RT1',
           'user': {'id': 'u-test', 'email': 'test@example.invalid'},
           'pseudo': 'Testeur', 'is_premium': False, 'sb': SB_URL}
# l'heure de la page peut etre avancee : window.__avance (ms)
AVANCE = r"""
(function () {
  var RD = Date;
  window.__avance = 0;
  class FD extends RD {
    constructor(...a) { if (a.length) super(...a); else super(RD.now() + window.__avance); }
    static now() { return RD.now() + window.__avance; }
  }
  window.Date = FD;
})();
"""
b = Browser(1280, 900)
r = Report()
P = '#plan-view '


def cloud():
    return (b.ev("JSON.parse(localStorage.getItem('__sbmock')||'{}')") or {}).get('cloud')


def autre(rev, fn):
    """L'autre appareil envoie une nouvelle copie, a partir de celle du Cloud."""
    c = copy.deepcopy(cloud())
    fn(c)
    c['_rev'] = rev
    b.ev("(function(c){var s=JSON.parse(localStorage.getItem('__sbmock')||'{}');"
         "s.cloud=c;s.keep='1';localStorage.setItem('__sbmock',JSON.stringify(s));"
         "return true;})(%s)" % J(c))


def reviens(attente=0.7):
    """Retour sur l'appli 40 s plus tard."""
    b.ev("window.__avance+=40000;"
         "document.dispatchEvent(new Event('visibilitychange'));true")
    b.wait(attente)


def compte(debut):
    c = sb_calls(b)
    return (len([x for x in c if x['m'] == 'GET' and
                 x['path'].startswith('/rest/v1/profiles')]) if debut == 'lu'
            else len([x for x in c if x['m'] == 'POST' and
                      'on_conflict=id' in x['path']]))


def titres():
    return b.ev("Array.from(document.querySelectorAll('#plan-view .pl-task-t'))"
                ".map(function(e){return e.textContent;})")


def tache(c, titre):
    p = c['justdo-discipline-plan']
    now = b.ev("Date.now()") + 5000
    jour = b.ev("(function(){var d=new Date();return d.getFullYear()+'-'+"
                "String(d.getMonth()+1).padStart(2,'0')+'-'+"
                "String(d.getDate()).padStart(2,'0');})()")
    p['agenda'].setdefault(jour, []).append({
        'id': 'tel-' + titre[:4], 'title': titre, 'start': None, 'end': None,
        'cat': 'prod', 'done': False, 'struck': False, 'ts': now})
    p['updated'] = now


try:
    mock_supabase(b)
    b.call('Page.addScriptToEvaluateOnNewDocument', {'source': AVANCE})
    start(b, extra="localStorage.setItem('justdo-auth-session',%s);"
          "localStorage.setItem('__sbmock',JSON.stringify({cloud:{},keep:'1'}))"
          % J(J(SESSION)))
    b.wait(1.2)
    b.ev("setView('plan');true")
    b.wait(0.3)
    click(b, P + '[data-act="mode"][data-v="list"]')
    b.wait(0.2)
    fill(b, P + '.pl-quick input[name="q"]', 'Fiche de physique')
    b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();true")
    ok = b.until("(function(){var c=(JSON.parse(localStorage.getItem('__sbmock')"
                 "||'{}').cloud||{})['justdo-discipline-plan'];return !!c && "
                 "JSON.stringify(c.agenda).indexOf('Fiche de physique')>0;})()", 6)
    r.check('un changement part tout seul vers le Cloud', ok)
    b.ev("window.__marque=1;true")

    print('[L\'autre appareil ajoute une tache]')
    b.wait(0.3)
    autre('tel-1', lambda c: tache(c, 'Rendre le DM'))
    n0 = compte('envoi')
    reviens()
    r.check('elle apparait en revenant sur l\'appli', titres() == [
        'Fiche de physique', 'Rendre le DM'], titres())
    r.check('sans recharger la page', b.ev("window.__marque") == 1)
    r.check('sans renvoyer la meme copie', compte('envoi') == n0,
            compte('envoi') - n0)
    # (l'appli verifie une derniere fois 1,5 s apres une fusion)
    b.wait(1.8)
    lu = compte('lu')
    reviens()
    r.check('rien de neuf : une petite question au serveur, rien d\'envoye',
            compte('lu') == lu + 1 and compte('envoi') == n0 and
            '_rev.neq.tel-1' in [x['path'] for x in sb_calls(b)
                                 if x['m'] == 'GET'][-1],
            [x['path'] for x in sb_calls(b)][-1])
    b.ev("document.dispatchEvent(new Event('visibilitychange'));true")
    b.wait(0.3)
    r.check('retour tout de suite apres : pas de nouvelle demande',
            compte('lu') == lu + 1)

    print('[Pendant une saisie]')
    autre('tel-2', lambda c: tache(c, 'Lire un article'))
    b.ev("(function(){var i=document.querySelector('#plan-view .pl-quick input');"
         "i.focus();i.value='Un texte en cours';return true;})()")
    reviens()
    r.check('le texte en cours reste, la page ne bouge pas', b.ev(
        "document.querySelector('#plan-view .pl-quick input').value") ==
        'Un texte en cours' and 'Lire un article' not in titres())
    b.ev("document.querySelector('#plan-view .pl-quick').requestSubmit();"
         "document.activeElement.blur();true")
    ok = b.until("Array.from(document.querySelectorAll('#plan-view .pl-task-t'))"
                 ".some(function(e){return e.textContent==='Lire un article';})", 8)
    r.check('une fois la saisie finie, tout est la', ok and sorted(titres()) ==
            ['Fiche de physique', 'Lire un article', 'Rendre le DM',
             'Un texte en cours'], titres())
    b.until("(JSON.parse(localStorage.getItem('__sbmock')||'{}').cloud||{})._rev"
            "!=='tel-2'", 5)
    r.check('et le Cloud a les deux', all(x in json.dumps(
        cloud()['justdo-discipline-plan'], ensure_ascii=False)
        for x in ('Lire un article', 'Un texte en cours')))

    print('[Minuteur, coche, suppression]')
    b.ev("setView('pomo');document.querySelector('#p-toggle').click();true")
    b.wait(0.3)
    fin = b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')).endAt")

    def coche(c):
        for l in c['justdo-discipline-plan']['agenda'].values():
            for x in list(l):
                if x['title'] == 'Rendre le DM':
                    x['done'] = True
                    x['ts'] = b.ev("Date.now()") + 9000
                if x['title'] == 'Fiche de physique':
                    l.remove(x)
                    c['justdo-discipline-plan']['deleted'][x['id']] = \
                        b.ev("Date.now()") + 9000
        c['justdo-discipline-plan']['updated'] = b.ev("Date.now()") + 9000
    autre('tel-3', coche)
    reviens(1.0)
    r.check('le minuteur continue', b.ev(
        "JSON.parse(localStorage.getItem('justdo-pomo-state')).endAt") == fin and
        b.ev("JSON.parse(localStorage.getItem('justdo-pomo-state')).run"))
    b.ev("setView('plan');true")
    b.wait(0.3)
    r.check('tache cochee et tache supprimee la-bas : pareil ici', b.ev(
        "document.querySelectorAll('#plan-view .pl-li.is-done').length") == 1 and
        'Fiche de physique' not in titres(), titres())
    r.check('toujours la meme page', b.ev("window.__marque") == 1)

    print('[Une fenetre ouverte]')
    b.ev("setView('sleep');true")
    b.wait(0.3)
    click(b, '#fab')
    b.wait(0.3)
    autre('tel-4', lambda c: tache(c, 'Preparer le sac'))
    reviens()
    r.check('la fenetre reste ouverte', has(b, '#entry-dlg[open]'))
    click(b, '#e-save')
    b.wait(0.3)
    ok = b.until("JSON.stringify(JSON.parse(localStorage.getItem("
                 "'justdo-discipline-plan')).agenda).indexOf('Preparer le sac')>0", 8)
    r.check('apres l\'avoir fermee, la suite arrive', ok)
    ok = b.until("(function(){var c=JSON.parse(localStorage.getItem('__sbmock')"
                 "||'{}').cloud||{};return Object.keys((c['justdo-data']||{}).sleep"
                 "||{}).length===1 && c._rev!=='tel-4';})()", 6)
    r.check('et la nuit saisie part vers le Cloud', ok)
finally:
    n = r.end(b)
    b.close()
sys.exit(1 if n else 0)
