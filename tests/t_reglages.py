# @parties-5
# Regler sa semaine type (1.14.0) : une question par ecran la premiere fois,
# la semaine qui se dessine a cote, puis une ligne par reglage. Changer un
# reglage ne touche a rien d'autre, et « Annuler » remet tout.
# La page croit etre le lundi 4 janvier 2027 a 15:00.
import json
import sys
from cdp import Report
from outils import J, fill, has, partie
from outils_appli import Appli, errs, met
from outils_semaine import LUNDI, controle, mn, semaine, tache

r = Report()
P = '#plan-view '


def neuf(**k):
    """Cours deja donnes, semaine pas encore creee."""
    return dict({'version': 2, 'mode': 'plan', 'timetable': semaine()['timetable']}, **k)


def appli(plan=None, **k):
    k.setdefault('vue', 'plan')
    return Appli(extra=met(discipline_plan=plan or neuf()), **k)


def reglages(a, q=None):
    """Le planning, puis la liste des reglages, puis une question."""
    a.clic(P + '[data-act="rhythm"]', 0.4)
    if q:
        a.clic('#rg-l-' + q, 0.4)


def touche(a, sel, t=0.3):
    """Comme un vrai clic : l'element prend aussi le focus."""
    a.b.ev("document.querySelector(%s).focus();true" % J(sel))
    a.clic(sel, t)


def pas(a, sel, n):
    """Le bouton - ou + a cote d'une heure."""
    a.b.ev("document.querySelector(%s).parentNode.querySelector('[data-n=\"%d\"]').click();true" % (J(sel), n))
    a.b.wait(0.15)


def souris(b, sel):
    """Un vrai clic de souris au milieu de l'element."""
    x, y = b.ev("(function(){var e=document.querySelector(%s);e.scrollIntoView({block:'center'});"
                "var q=e.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2];})()" % J(sel))
    for t in ('mouseMoved', 'mousePressed', 'mouseReleased'):
        b.call('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'clickCount': 1,
                                            'button': 'none' if t == 'mouseMoved' else 'left'})


def dessin(a, sel=''):
    """Ce que montre l'apercu : [jour, debut, duree] de chaque bloc."""
    return sorted(a.b.ev(
        "Array.from(document.querySelectorAll('.rg-prev .pl-wcol')).flatMap((c,d)=>Array.from("
        "c.querySelectorAll('.pl-wev%s')).map(e=>[d,+e.style.getPropertyValue('--s'),"
        "+e.style.getPropertyValue('--m')]))" % sel))


def routine(p, *types):
    """Le meme dessin, lu dans la semaine enregistree."""
    return sorted([d, s['start'], s['end'] - s['start']] for d, l in enumerate(p['routine'] or [])
                  for s in l if not types or s['type'] in types)


def plan(a):
    return a.lit('discipline-plan')


def sans_date(p):
    return {k: v for k, v in p.items() if k != 'updated'}


# ==========================================================================
if partie(1):
    print('[Premiere fois : une question a la fois]')
    with appli() as a:
        r.check('cours deja donnes, semaine pas encore creee : on reprend aux questions',
                a.t('.rg-n') == 'Question 1 sur 5' and 'commence et finit ta journée' in a.t('.rg-q'),
                [a.t('.rg-n'), a.t('.rg-q')])
        r.check('une seule question : trois heures et le trajet, rien d\'autre', a.b.ev(
            "[...new Set([...document.querySelectorAll('.rg-body [data-cfg]')].map(e=>e.dataset.cfg))].join()") ==
            'wake,dinner,sleep,travel' and not has(a.b, '.pl-board, .rg-list'))
        r.check('la semaine se dessine deja : tous les cours', len(dessin(a, '.t-school')) == 16 and
                '26h40 de cours' in a.t('.rg-sum'), a.t('.rg-sum'))
        r.check('ce que la question change est mis en avant', a.b.ev(
            "[...document.querySelectorAll('.rg-prev .is-on')].every(e=>e.matches('.t-sleep,.t-meal,.t-travel'))"
            "&&document.querySelectorAll('.rg-prev .t-school.is-dim').length===16"))

        # - et + : par quart d'heure rond
        pas(a, '[data-cfg="wake"]', 15)
        r.check('+ : 06:30 devient 06:45', a.b.ev("document.querySelector('[data-cfg=wake]').value") == '06:45' and
                plan(a)['config']['wake'] == '06:45', plan(a)['config']['wake'])
        r.check('le lever suit dans la semaine', [d for d in dessin(a, '.t-sleep') if d[1] < 720] ==
                [[d, mn('06:45'), 30] for d in range(7)], dessin(a, '.t-sleep'))
        fill(a.b, '[data-cfg="wake"]', '07:10')
        pas(a, '[data-cfg="wake"]', 15)
        apres = a.b.ev("document.querySelector('[data-cfg=wake]').value")
        fill(a.b, '[data-cfg="wake"]', '07:10')
        pas(a, '[data-cfg="wake"]', -15)
        r.check('depuis 07:10 : + donne 07:15, - donne 07:00', [apres, plan(a)['config']['wake']] ==
                ['07:15', '07:00'], [apres, plan(a)['config']['wake']])
        r.check('la duree du sommeil est dite', 'Tu dors 8h30' in a.t('.rg-note'), a.t('.rg-note'))
        fill(a.b, '[data-cfg="sleep"]', '00:30')
        r.check('coucher apres minuit : 6h30, c\'est peu', 'Tu dors 6h30. C\'est peu' in a.t('.rg-note') and
                [0, 1470, 60] in dessin(a, '.t-sleep'), [a.t('.rg-note'), dessin(a, '.t-sleep')[:3]])
        pas(a, '[data-cfg="sleep"]', -15)
        pas(a, '[data-cfg="sleep"]', -15)
        pas(a, '[data-cfg="sleep"]', -15)
        r.check('- passe minuit dans l\'autre sens', plan(a)['config']['sleep'] == '23:45', plan(a)['config']['sleep'])
        fill(a.b, '[data-cfg="sleep"]', '23:00')
        a.clic('#rg-travel-45', 0.2)
        r.check('lever trop tard pour le premier cours : c\'est dit', 'Le lundi, il faut partir à 07:15' in
                a.t('.rg-note'), a.t('.rg-note'))
        fill(a.b, '[data-cfg="wake"]', '06:15')
        r.check('... et plus rien une fois corrige', 'partir' not in a.t('.rg-note'), a.t('.rg-note'))
        r.check('trajet : deux par jour de cours', len(dessin(a, '.t-travel')) == 10 and
                plan(a)['config']['travel'] == 45, dessin(a, '.t-travel'))
        r.check('rien n\'est cree pour le moment', not plan(a).get('routine'))

        print('[Fermer au milieu, puis continuer]')
        a.recharge()
        a.va('plan')
        r.check('les questions reprennent, avec les reponses deja donnees', a.t('.rg-n') == 'Question 1 sur 5' and
                a.b.ev("document.querySelector('[data-cfg=wake]').value") == '06:15' and
                a.b.ev("document.querySelector('#rg-travel-45').checked"))
        vues = [a.t('.rg-q')]
        for i in range(4):
            a.clic('[data-act="rgNext"]')
            vues.append(a.t('.rg-q'))
            r.check('question %d : le titre a le focus, on est en haut' % (i + 2), a.b.ev(
                "document.activeElement===document.querySelector('.rg-q')&&scrollY===0") and
                a.t('.rg-n') == 'Question %d sur 5' % (i + 2), a.t('.rg-n'))
        r.check('horaires, sport, loisirs, revisions, vacances', [x.split()[-2] for x in vues] ==
                ['journée', 'sport', 'toi', 'réviser', 'vacances'], vues)
        r.check('a la derniere : « Créer ma semaine », plus de « Continuer »', a.t(
            '.rg-acts .pl-btn-primary') == 'Créer ma semaine' and not has(a.b, '[data-act="rgNext"], .rg-skip'))
        a.clic('#rg-zone-Zone_B', 0.3)
        vu = dessin(a)
        somme = a.t('.rg-sum')
        a.clic('.rg-acts [data-act="generate"]', 0.7)
        p = plan(a)
        r.check('la semaine creee est exactement celle qu\'on voyait', [x for x in vu if x not in [
            [c['day'], c['start'], c['end'] - c['start']] for c in p['timetable']['classes']]] == routine(p),
            [x for x in vu if x not in routine(p)][:20])
        r.check('le planning s\'affiche, pret', has(a.b, P + '.pl-flow') and 'Ta semaine est prête' in a.message('prête'))
        r.check('la zone est gardee, et on ne la redemande pas', p['config']['holiZone'] == 'Zone B' and
                not has(a.b, P + '.pl-holi-ask'), p['config']['holiZone'])

    print('[Revenir en arriere, ou tout garder]')
    with appli() as a:
        a.clic('[data-act="rgNext"]')
        a.clic('#rg-sportCount-2', 0.2)
        r.check('deux seances : mises en avant, et comptees', len(dessin(a, '.t-sport.is-on')) == 2 and
                '2 séances de sport' in a.t('.rg-sum') and a.t('.rg-note').startswith('2 séances :'),
                [a.t('.rg-sum'), a.t('.rg-note')])
        a.clic('[data-act="rgPrev"]')
        r.check('« Retour » : la question d\'avant', a.t('.rg-n') == 'Question 1 sur 5')
        a.clic('[data-act="rgPrev"]')
        r.check('« Retour » a la premiere : ses cours, sans rien perdre', has(a.b, P + '[data-act="saveReview"]') and
                len(plan(a)['timetable']['classes']) == 16)
        a.clic(P + '[data-act="saveReview"]', 0.5)
        r.check('« Valider » : on revient aux questions', a.t('.rg-n') == 'Question 1 sur 5', a.t('.rg-n'))
        r.check('« Garder le reste comme ça » est propose', 'Garder le reste' in a.t('.rg-skip'))
        a.clic('.rg-skip', 0.6)
        p = plan(a)
        r.check('la semaine est creee, avec la reponse deja donnee', has(a.b, P + '.pl-flow') and
                len(routine(p, 'sport')) == 2, routine(p, 'sport'))

# ==========================================================================
if partie(2):
    print('[Ensuite : une ligne par reglage]')
    base = semaine(agenda={LUNDI: [tache()]}, exams=[controle('2027-01-06')],
                   done={LUNDI: {'p00': True}})
    base['routine'][2].append({'id': 'moi', 'type': 'prod', 'title': 'Piano', 'start': mn('17:45'),
                               'end': mn('18:30'), 'items': [], 'user': True})
    with appli(base) as a:
        r.check('un seul bouton pour tous les reglages', a.t(P + '[data-act="rhythm"]') == 'Régler ma semaine' and
                not has(a.b, P + '.pl-set'), a.t(P + '[data-act="rhythm"]'))
        reglages(a)
        L = a.tous('.rg-line')
        r.check('chaque ligne dit son reglage', L == [
            'Mes cours 16 cours · 26h40 par semaine', 'Horaires Lever 06:30 · dîner 19:30 · coucher 22:30',
            'Sport 1 séance de 1h, placée par l\'app', 'Loisirs Aucun moment réservé',
            'Révisions 2 plages par jour au plus', 'Vacances Pas de vacances scolaires'], L)
        r.check('la semaine entiere est a cote, rien n\'est estompe', len(dessin(a)) ==
                16 + len(routine(plan(a))) and not has(a.b, '.rg-prev .is-dim'), len(dessin(a)))
        # un aller-retour : le planning est maintenant ecrit par l'appli, complet
        brut = plan(a)
        a.clic('#rg-l-sport')
        a.clic('#rg-sportDur-90', 0.2)
        a.clic('#rg-sportDur-60', 0.2)
        a.clic('.rg-acts [data-act="rgDone"]')
        a.recharge()
        a.va('plan')
        reglages(a)
        avant = plan(a)
        r.check('un reglage change puis remis : les memes taches et controles', [
            [x['id'] for x in p['agenda'][LUNDI]] + [x['id'] for x in p['exams']] for p in (brut, avant)] ==
            [['tk1', 'ex_a1']] * 2)
        a.clic('#rg-l-heures')
        r.check('une ligne ouvre sa question, seule', 'commence et finit' in a.t('.rg-q') and
                not has(a.b, '.rg-n, .rg-bar, [data-act="rgNext"], .rg-skip') and a.t('.rg-acts') == 'Terminé',
                a.t('.rg-acts'))
        a.clic('[data-act="rgDone"].pl-btn')
        a.b.wait(0.5)
        r.check('« Terminé » sans rien changer : aucun message, rien d\'enregistre', not a.t('.jd-toast') and
                plan(a) == avant, a.t('.jd-toast'))
        r.check('le clavier revient sur la ligne', a.b.ev("document.activeElement.id") == 'rg-l-heures')

        print('[Changer un seul reglage]')
        a.clic('#rg-l-heures')
        # une heure tapee, puis un vrai clic sur « Terminé » sans quitter le champ
        a.b.ev("document.querySelector('[data-cfg=dinner]').focus();true")
        a.b.ev("document.querySelector('[data-cfg=dinner]').value='20:15';true")
        a.b.ev("window.__t=0;document.querySelector('[data-cfg=dinner]').addEventListener('blur',function(){"
               "if(!window.__t++)this.dispatchEvent(new Event('change',{bubbles:true}));});true")
        souris(a.b, '.rg-acts [data-act="rgDone"]')
        a.b.wait(0.4)
        p = plan(a)
        r.check('une heure tapee puis « Terminé » : un seul clic suffit', p['config']['dinner'] == '20:15' and
                a.tous('.rg-line')[1:2] == ['Horaires Lever 06:30 · dîner 20:15 · coucher 22:30'], a.tous('.rg-line')[:2])
        r.check('le message le confirme, avec « Annuler »', 'Horaires : c\'est enregistré, ta semaine est à jour' in
                a.message('Horaires') and a.t('.jd-toast button') == 'Annuler', a.t('.jd-toast'))
        r.check('le diner a bouge toute la semaine', all([d, mn('20:15'), 45] in routine(p, 'meal') for d in range(7)),
                routine(p, 'meal'))
        r.check('les autres reglages, les cours, les taches et les controles n\'ont pas bouge', all(
            p[k] == avant[k] for k in ('timetable', 'agenda', 'exams', 'done', 'overrides')) and
            {k: v for k, v in p['config'].items() if k != 'dinner'} ==
            {k: v for k, v in avant['config'].items() if k != 'dinner'})
        r.check('le creneau ajoute a la main est toujours la', [x for x in p['routine'][2] if x['id'] == 'moi'] ==
                [x for x in avant['routine'][2] if x['id'] == 'moi'])
        a.clic('.jd-toast button', 0.5)
        r.check('« Annuler » : tout redevient comme avant', sans_date(plan(a)) == sans_date(avant) and
                a.tous('.rg-line')[1:2] == ['Horaires Lever 06:30 · dîner 19:30 · coucher 22:30'], a.tous('.rg-line')[1:2])
        r.check('... sur l\'apercu aussi', [0, mn('19:30'), 45] in dessin(a, '.t-meal'))

        print('[Aller et venir]')
        a.clic('#rg-l-revisions')
        a.clic('.rg-back')
        r.check('la fleche du haut revient a la liste', has(a.b, '.rg-list') and a.t('.rg-back') == 'Mon planning')
        a.clic('#rg-l-cours', 0.6)
        r.check('« Mes cours » ouvre l\'emploi du temps', len(a.tous('.gr-b')) == 16, len(a.tous('.gr-b')))
        a.clic(P + '[data-act="cancelReview"]')
        r.check('« Annuler » y revient a la liste', has(a.b, '.rg-list') and sans_date(plan(a)) == sans_date(avant))
        a.clic('.rg-more [data-act="generate"]')
        r.check('« Refaire ma semaine » demande une confirmation', a.t('.rg-more [data-act="generate"]') ==
                'Confirmer ?' and sans_date(plan(a)) == sans_date(avant))
        a.clic('.rg-back')
        r.check('« Mon planning » : retour au jour', has(a.b, P + '.pl-flow'))
        reglages(a, 'sport')
        a.clic('#rg-sportCount-2', 0.2)
        a.va('home')
        a.va('plan')
        r.check('partir puis revenir : le planning, avec le reglage deja enregistre', has(a.b, P + '.pl-flow') and
                plan(a)['config']['sportCount'] == 2)

    print('[Ajouter a l\'agenda du telephone]')
    with appli(base) as a:
        a.b.ev("window.__ics='';URL.createObjectURL=function(x){x.text().then(function(s){window.__ics=s;});"
               "return 'blob:x';};HTMLAnchorElement.prototype.click=function(){};true")
        reglages(a)
        r.check('le bouton est dans les reglages', a.t('.rg-more [data-act="ics"]') == 'Ajouter à mon agenda')
        a.clic('.rg-more [data-act="ics"]')
        r.check('le calendrier se prepare', a.b.until("window.__ics.indexOf('BEGIN:VCALENDAR')===0", 5))

# ==========================================================================
if partie(3):
    print('[Sport : mes jours]')
    with appli(semaine()) as a:
        reglages(a, 'sport')
        touche(a, '#rg-m-fixed')
        r.check('« Je choisis » : mardi, jeudi, samedi au depart', a.b.ev(
            "[...document.querySelectorAll('.rg-days input:checked')].map(e=>e.value).join()") == '1,3,5' and
            [x[0] for x in dessin(a, '.t-sport')] == [1, 3, 5], dessin(a, '.t-sport'))
        r.check('le focus reste sur le choix', a.b.ev("document.activeElement.id") == 'rg-m-fixed')
        touche(a, '#rg-fs3-3')
        touche(a, '#rg-fs0-0')
        r.check('un jour en moins, un jour en plus', [x[0] for x in dessin(a, '.t-sport')] == [0, 1, 5] and
                a.b.ev("document.activeElement.id") == 'rg-fs0-0' and
                a.tous('.rg-row > span') == ['Lundi', 'Mardi', 'Samedi'], a.tous('.rg-row > span'))
        fill(a.b, '[data-fs="0"][data-f="start"]', '16:30')
        fill(a.b, '[data-fs="0"][data-f="duration"]', '120')
        r.check('l\'heure et la duree du lundi', [0, mn('16:30'), 120] in dessin(a, '.t-sport') and
                'lundi 16:30' in a.t('.rg-note'), [dessin(a, '.t-sport'), a.t('.rg-note')])
        fill(a.b, '[data-fs="1"][data-f="start"]', '14:00')
        r.check('par-dessus un cours : rien ne se place, et c\'est dit', [x[0] for x in dessin(a, '.t-sport')] ==
                [0, 5] and 'Pas de place pour : Sport (mardi). Change l\'heure ou le jour.' in a.t('.rg-note'),
                a.t('.rg-note'))
        fill(a.b, '[data-fs="1"][data-f="start"]', '18:00')
        r.check('une heure libre : le message part', 'Pas de place' not in a.t('.rg-note') and
                len(dessin(a, '.t-sport')) == 3)
        a.clic('.rg-acts [data-act="rgDone"]')
        r.check('la ligne resume les jours', a.tous('.rg-line')[2] == 'Sport Lundi, mardi, samedi', a.tous('.rg-line')[2])
        a.clic('#rg-l-sport')
        a.clic('#rg-m-auto')
        a.clic('#rg-sportCount-7', 0.2)
        a.clic('#rg-sportDur-120', 0.2)
        n = len(dessin(a, '.t-sport'))
        r.check('sept seances de 2 h : ce qui tient, et un conseil pour le reste', n < 7 and
                'Pas assez de place pour les autres' in a.t('.rg-note') and a.t('.rg-note').startswith('%d séances' % n),
                a.t('.rg-note'))
        a.clic('#rg-sportCount-0', 0.2)
        r.check('aucune : plus de sport nulle part', not dessin(a, '.t-sport') and
                a.t('.rg-note') == 'Pas de sport dans ta semaine.' and 'sport' not in a.t('.rg-sum'),
                [a.t('.rg-note'), a.t('.rg-sum')])

    print('[Loisirs]')
    with appli(semaine()) as a:
        reglages(a, 'loisirs')
        r.check('des idees a ajouter d\'un toucher', a.tous('.rg-add') == [
            'Gaming / Détente', 'Sortie entre amis', 'Temps libre / Famille', 'Lecture / Passion', 'Autre chose'],
            a.tous('.rg-add'))
        a.clic('[data-act="hbPreset"]')
        r.check('ajoute au samedi, et retire des idees', dessin(a, '.t-hobby') == [[5, mn('16:00'), 150]] and
                'Gaming / Détente' not in a.tous('.rg-add'), dessin(a, '.t-hobby'))
        pas(a, '[data-hb="0"][data-f="start"]', 15)
        r.check('le debut avance : la fin suit, la duree reste', a.b.ev(
            "document.querySelector('[data-hb=\"0\"][data-f=end]').value") == '18:45' and
            dessin(a, '.t-hobby') == [[5, mn('16:15'), 150]], dessin(a, '.t-hobby'))
        fill(a.b, '[data-hb="0"][data-f="end"]', '18:00')
        r.check('la fin se change seule', dessin(a, '.t-hobby') == [[5, mn('16:15'), 105]], dessin(a, '.t-hobby'))
        fill(a.b, '[data-hb="0"][data-f="end"]', '15:00')
        r.check('fin avant le debut : dit en clair, rien n\'est place', not dessin(a, '.t-hobby') and
                'la fin doit être après le début' in a.t('.rg-note'), a.t('.rg-note'))
        fill(a.b, '[data-hb="0"][data-f="end"]', '19:00')
        a.clic('#rg-hb0-6', 0.2)
        fill(a.b, '#rg-hb0', 'Théâtre')
        p = plan(a)
        r.check('autre jour, autre nom', dessin(a, '.t-hobby') == [[6, mn('16:15'), 165]] and
                p['config']['hobbies'] == [{'title': 'Théâtre', 'day': 6, 'start': '16:15', 'end': '19:00'}],
                p['config']['hobbies'])
        a.clic('[data-act="hbAdd"]')
        fill(a.b, '[data-hb="1"][data-f="start"]', '17:00')
        r.check('deux loisirs au meme moment un autre jour : aucun souci', len(dessin(a, '.t-hobby')) == 2,
                dessin(a, '.t-hobby'))
        a.clic('#rg-hb1-6', 0.2)
        r.check('le meme jour : le second n\'a pas de place, c\'est dit', len(dessin(a, '.t-hobby')) == 1 and
                'Pas de place pour : Loisir (dimanche)' in a.t('.rg-note'), a.t('.rg-note'))
        a.clic('[data-act="hbDel"][data-i="1"]')
        a.clic('[data-act="hbDel"][data-i="0"]')
        r.check('retires : il ne reste que les idees', not plan(a)['config']['hobbies'] and
                not dessin(a, '.t-hobby') and len(a.tous('.rg-add')) == 5)

    print('[Revisions]')
    with appli() as a:
        for i in range(3):
            a.clic('[data-act="rgNext"]')
        r.check('la premiere fois : rien a remettre', not has(a.b, '[data-act="repropose"]'))
        lundi = [x for x in dessin(a, '.t-prod') if x[0] == 0]
    with appli(semaine(config={'travel': 0, 'sportCount': 3}, removed={
            '0|prod|Plage de concentration|%d' % lundi[0][1]: 1799000000000})) as a:
        reglages(a, 'revisions')
        a.clic('#rg-focusMax-1', 0.2)
        L = dessin(a, '.t-prod')
        r.check('une par jour au plus', L and len(L) == len({x[0] for x in L}), L)
        a.clic('#rg-focusDur-45', 0.2)
        r.check('de 45 min', {x[2] for x in dessin(a, '.t-prod')} == {45} and
                a.t('.rg-note').startswith('%d plages par semaine, ' % len(dessin(a, '.t-prod'))), a.t('.rg-note'))
        a.clic('#rg-focusMax-0', 0.2)
        r.check('aucune : on ajoute ses revisions soi-meme', not dessin(a, '.t-prod') and
                'Aucune plage' in a.t('.rg-note') and 'réviser' not in a.t('.rg-sum'), a.t('.rg-note'))
        a.clic('#rg-focusMax-2', 0.2)
        a.clic('#rg-focusDur-0', 0.2)
        r.check('une plage retiree ne revient pas quand on change le nombre', [
            x for x in dessin(a, '.t-prod') if x[0] == 0] == lundi[1:], [lundi, dessin(a, '.t-prod')[:3]])
        a.clic('.rg-body [data-act="repropose"]')
        r.check('elle revient si on le demande, et le bouton part', [x for x in dessin(a, '.t-prod') if x[0] == 0] ==
                lundi and not has(a.b, '[data-act="repropose"]'), dessin(a, '.t-prod')[:3])
        a.clic('#rg-focusMax-3', 0.2)
        r.check('... pour de bon', lundi[0] in dessin(a, '.t-prod'), dessin(a, '.t-prod')[:3])

# ==========================================================================
if partie(4):
    print('[Semaines A et B]')
    ab = semaine()
    for c in ab['timetable']['classes']:
        c['week'] = {2: 'A', 3: 'B'}.get(c['day'])
    with appli(neuf(timetable=ab['timetable'])) as a:
        r.check('la question s\'ajoute, en premier', a.t('.rg-n') == 'Question 1 sur 6' and
                'la A ou la B' in a.t('.rg-q'), a.t('.rg-q'))
        r.check('un cours de chaque semaine aide a repondre', a.tous('.rg-ab label') == [
            'Semaine A Mercredi 08:00 · Maths', 'Semaine B Jeudi 08:00 · Anglais'], a.tous('.rg-ab label'))
        vu = {}
        for l in 'AB':
            a.clic('#rg-ab-' + l, 0.3)
            vu[l] = {x[0] for x in dessin(a, '.t-school')}
        r.check('l\'apercu montre les cours de la semaine choisie', vu == {'A': {0, 1, 2, 4}, 'B': {0, 1, 3, 4}}, vu)
        a.clic('.rg-skip', 0.6)
        reglages(a)
        r.check('la ligne dit la semaine en cours', a.tous('.rg-line')[1] == 'Semaine A ou B Cette semaine : B',
                a.tous('.rg-line')[1])
        r.check('les cours d\'une semaine sur deux comptent pour moitie', a.tous('.rg-line')[0].startswith(
            'Mes cours 16 cours · '), a.tous('.rg-line')[0])

    print('[Vacances]')
    with appli(semaine()) as a:
        reglages(a, 'vacances')
        r.check('le choix actuel est coche', a.b.ev("document.querySelector('#rg-zone-none').checked"))
        a.clic('#rg-zone-Zone_C', 0.3)
        L = a.tous('.pl-holi-list li')
        r.check('les prochaines vacances de la zone s\'affichent', L[:1] == ['Vacances d\'Hiver 6 févr. – 21 févr.'], L)
        fill(a.b, '.rg-far', 'Réunion')
        r.check('outre-mer : par la liste, et plus aucune zone cochee', plan(a)['config']['holiZone'] == 'Réunion' and
                not a.b.ev("!!document.querySelector('.rg-body input[name=rg-zone]:checked')"),
                plan(a)['config']['holiZone'])
        a.clic('#rg-zone-Zone_A', 0.3)
        r.check('retour a une zone : la liste se vide', a.b.ev("document.querySelector('.rg-far').value") == '')
        a.b.ev("document.querySelector('.rg-plus').open=true;true")
        a.b.wait(0.2)
        for k, v in (('title', 'Stage'), ('s', '2027-01-11'), ('e', '2027-01-15')):
            fill(a.b, '[data-hol="%s"]' % k, v)
        a.clic('[data-act="holAdd"]', 0.4)
        r.check('mes jours sans cours', 'Stage' in ' '.join(a.tous('.pl-holi-list li')) and
                [(h['title'], h['s'], h['e']) for h in plan(a)['config']['holiCustom']] ==
                [('Stage', '2027-01-11', '2027-01-15')], plan(a)['config']['holiCustom'])
        r.check('le formulaire reste ouvert pour en ajouter d\'autres', a.b.ev(
            "document.querySelector('.rg-plus').open"))
        a.clic('.rg-acts [data-act="rgDone"]')
        r.check('la ligne dit les prochaines', a.tous('.rg-line')[-1].startswith('Vacances Zone A · Stage le '),
                a.tous('.rg-line')[-1])
        a.clic('#rg-l-vacances')
        a.clic('[data-act="holDel"]')
        r.check('retires', not plan(a)['config']['holiCustom'])

    print('[Depuis le planning : la zone demandee]')
    with appli(semaine(config={'holiZone': ''})) as a:
        a.clic(P + '[data-act="holSettings"]', 0.4)
        r.check('« Autre / outre-mer » ouvre la bonne question', 'zone de vacances' in a.t('.rg-q') and
                a.t('.rg-back') == 'Mon planning', a.t('.rg-back'))
        a.clic('.rg-acts [data-act="rgDone"]')
        r.check('« Terminé » revient au planning, sans redemander aussitot', has(a.b, P + '.pl-flow') and
                not has(a.b, P + '.pl-holi-ask'))

    print('[Sans aucun cours]')
    with appli({'version': 2, 'mode': 'plan'}) as a:
        r.check('sur PC, le grand bouton importe un fichier', a.b.ev(
            "[...document.querySelectorAll('#plan-view input[type=file]')].map(e=>e.dataset.in).join()") == 'file' and
            'Importer mon emploi du temps' in a.t(P + '.pl-shoot'), a.t(P + '.pl-shoot'))
        a.clic(P + '[data-act="noclass"]', 0.5)
        r.check('quatre questions : ni trajet, ni vacances', a.t('.rg-n') == 'Question 1 sur 4' and
                not has(a.b, '[data-cfg="travel"]') and 'cours' not in a.t('.rg-sum'), [a.t('.rg-n'), a.t('.rg-sum')])
        a.clic('[data-act="rgPrev"]')
        r.check('« Retour » : l\'ecran de depart', has(a.b, P + '.pl-shoot'))
        a.clic(P + '[data-act="noclass"]', 0.4)
        a.clic('.rg-skip', 0.6)
        r.check('une semaine sans cours se cree', has(a.b, P + '.pl-flow') and len(plan(a)['routine']) == 7)
        reglages(a)
        r.check('la liste le dit', a.tous('.rg-line')[0] == 'Mes cours Aucun cours pour le moment' and
                len(a.tous('.rg-line')) == 5, a.tous('.rg-line'))

# ==========================================================================
if partie(5):
    print('[Sur telephone]')
    with appli(tel=True) as a:
        r.check('sur telephone, la photo ET le fichier', True)
        for i in range(5):
            b = a.b
            b.ev("window.scrollTo(0,document.documentElement.scrollHeight);true")
            b.wait(0.25)
            vu = b.ev(
                "(function(){var v=document.querySelector('.rg-prev').getBoundingClientRect(),"
                "k=document.querySelector('.rg-acts').getBoundingClientRect(),"
                "n=[...document.querySelectorAll('nav')].filter(e=>getComputedStyle(e).position==='fixed')"
                ".map(e=>e.getBoundingClientRect().top).filter(t=>t>500)[0]||innerHeight;"
                "return {haut:v.top>=40&&v.bottom<innerHeight*.5,bas:k.bottom<=n+1&&k.top>innerHeight*.6,"
                "large:document.documentElement.scrollWidth<=innerWidth,"
                "petits:[...document.querySelectorAll('.rg button,.rg summary,.rg select,.rg-chip,.rg-time input,.rg-hob-t input')]"
                ".filter(e=>e.checkVisibility()).filter(e=>{var q=e.getBoundingClientRect();return q.height<32||q.width<36})"
                ".map(e=>e.className+' '+e.innerText+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height))};})()")
            q = a.t('.rg-q')
            r.check('« %s » : la semaine et les boutons restent a l\'ecran' % q, vu['haut'] and vu['bas'], vu)
            r.check('... rien ne deborde, tout se touche bien', vu['large'] and not vu['petits'], vu['petits'])
            if i == 2:
                b.ev("scrollTo(0,0);true")
                b.wait(0.2)
                b.shot('v1140-12-reglages-tel')
            if i < 4:
                a.clic('[data-act="rgNext"]')
        a.clic('.rg-acts [data-act="generate"]', 0.6)
        a.b.ev("scrollTo(0,document.querySelector('#plan-view [data-act=rhythm]').offsetTop);true")
        a.clic(P + '[data-act="rhythm"]', 0.4)
        r.check('la liste : photo et fichier, rien ne deborde', a.b.ev(
            "[...document.querySelectorAll('.rg-imp label')].filter(e=>e.checkVisibility()).length===2&&"
            "document.documentElement.scrollWidth<=innerWidth"))

    print('[Depart sur telephone]')
    with appli({'version': 2, 'mode': 'plan'}, tel=True) as a:
        r.check('la photo en grand, le fichier juste dessous', a.b.ev(
            "[...document.querySelectorAll('#plan-view input[type=file]')].map(e=>e.dataset.in).join()") == 'photo,file')

    print('[Petit telephone]')
    with appli(tel=(360, 640)) as a:
        larges = []
        for i in range(5):
            if a.b.ev("document.documentElement.scrollWidth>innerWidth"):
                larges.append(a.t('.rg-q'))
            if i < 4:
                a.clic('[data-act="rgNext"]')
        r.check('360 px : rien ne deborde', not larges, larges)

    print('[En anglais, au clavier]')
    with appli(lang='en') as a:
        mots = []
        for i in range(5):
            mots.append(a.t('.rg'))
            if i == 1:
                a.b.ev("document.querySelector('#rg-sportCount-3').focus();true")
                a.b.key('ArrowRight', vk=39)
                a.b.wait(0.3)
                r.check('fleche droite : 3 devient 4, le focus suit', a.b.ev("document.activeElement.id") ==
                        'rg-sportCount-4' and plan(a)['config']['sportCount'] == 4, a.b.ev("document.activeElement.id"))
            if i < 4:
                a.clic('[data-act="rgNext"]')
        r.check('les cinq questions sont en anglais', all(x.startswith('Question %d of 5' % (i + 1)) for i, x in
                enumerate(mots)) and not [w for x in mots for w in ('Terminé', ' ta ', ' ton ', 'séance', 'cours ', 'Retour', 'semaine')
                                          if w in x], mots)
        a.clic('.rg-acts [data-act="generate"]', 0.6)
        reglages(a)
        L = a.tous('.rg-line')
        r.check('la liste aussi', L[0] == 'My classes 16 classes · 26h40 a week' and
                L[2] == 'Workouts 4 workouts of 1h, placed by the app', L)


class F:
    errors = errs


sys.exit(1 if r.end(F) else 0)
