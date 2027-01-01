# @postgres
# Les rappels, cote serveur : supabase/rappels.sql et rappels-planning.sql
# executes sur un vrai PostgreSQL de ce PC. Quand le service de notifications
# ne connait plus un appareil, la fonction push-rappels efface son abonnement :
# elle en a le droit, et elle n'a que celui-la.
import os
import time
from cdp import Report
from outils import ROOT
from outils_pg import Base, Pg, PgErreur, lit

r = Report()
r.errors = []
SQL = [os.path.join(ROOT, 'supabase', f) for f in ('rappels.sql', 'rappels-planning.sql')]
base = Base()
adm = base.pg
# le coffre de Supabase (Vault), en plus simple
adm.q("""create schema vault;
create table vault.secrets (id uuid default gen_random_uuid(), name text unique, description text, secret text);
create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text, new_description text) returns uuid
language sql as $$ insert into vault.secrets (name, description, secret)
  values (new_name, new_description, new_secret) returning id $$;""")
for f in SQL:
    base.fichier(f)
ALICE = base.compte('alice')
api = Pg(base.port, 'authenticator')


def appel(role, sql, uid=None):
    """Une demande faite comme l'API de Supabase : un role, avec ou sans compte."""
    jeton = {'role': role, 'sub': uid} if uid else {'role': role}
    try:
        api.q("begin; set local role %s; select set_config('request.jwt.claims', %s, true)"
              % (role, lit(jeton)))
        v = api.q(sql)
        api.q('commit')
        return v
    except PgErreur:
        api.q('rollback')
        raise


def refus(role, sql, uid=None):
    try:
        appel(role, sql, uid)
        return 'accepte'
    except PgErreur as e:
        return e.code


def adresse(nom):
    return 'https://fcm.googleapis.com/fcm/send/' + nom


def abonne(nom, uid=None):
    """L'appareil s'abonne et envoie son planning, comme notif.js et planning.js."""
    role, t = 'authenticated' if uid else 'anon', int(time.time()) + 3600
    appel(role, "select public.push_setup(%s, %s, %s, 'Europe/Paris', 'fr', current_date, 3, null, null, "
          "true, 0, '{prod,task}')" % (lit(adresse(nom)), lit('p' * 87), lit('a' * 22)), uid)
    ev = [{'k': 'maths', 'a': t, 'e': t + 3600, 't': 'prod', 'n': 'Maths', 'i': ''},
          {'k': 'lire', 'a': t + 86400, 't': 'task', 'n': 'Lire', 'i': ''}]
    return appel(role, 'select public.push_plan_set(%s, %s) as n' % (lit(adresse(nom)), lit(ev)), uid)[0]['n']


def efface(nom):
    """La demande exacte de push-rappels : DELETE /push_subs?endpoint=eq.(adresse)."""
    try:
        return int(appel('service_role', 'with p as (delete from public.push_subs where push_subs.endpoint '
                         '= %s returning 1) select count(*) as n from p' % lit(adresse(nom)))[0]['n'])
    except PgErreur as e:
        return e.code


def abonnes():
    return [x['n'] for x in adm.q("select split_part(endpoint, '/', 6) as n from public.push_subs order by 1")]


def prevus(uid=None, nom=None):
    return int(adm.un('select count(*) from public.push_plan where %s' % (
        'user_id = ' + lit(uid) if uid else 'endpoint = ' + lit(adresse(nom)))))


def a_prevenir():
    """Le creneau de maths commence : a qui push-rappels doit-elle ecrire ?"""
    adm.q("update public.push_plan set at = now() - interval '1 minute', ends = now() + interval '1 hour', "
          "created_at = now() - interval '2 hours' where key = 'maths';"
          "update public.push_subs set plan_last = now() - interval '1 hour'")
    return sorted(x['endpoint'].split('/')[-1] for x in appel('service_role', 'select * from public.push_due()'))


print('[Un appareil qui n\'existe plus]')
abonne('ancien-pc', ALICE)
abonne('nouveau-pc', ALICE)
n = abonne('sans-compte')
r.check('trois appareils abonnes, chacun avec son planning',
        abonnes() == ['ancien-pc', 'nouveau-pc', 'sans-compte'] and n == '2' and
        prevus(ALICE) == 2 and prevus(nom='sans-compte') == 2, [abonnes(), n, prevus(ALICE)])
r.check('au debut d\'un creneau, les trois sont prevenus',
        a_prevenir() == ['ancien-pc', 'nouveau-pc', 'sans-compte'], a_prevenir())
n = efface('ancien-pc')
r.check('l\'ancien appareil est efface par le serveur', n == 1, n)
r.check('les autres appareils restent abonnes', abonnes() == ['nouveau-pc', 'sans-compte'], abonnes())
r.check('le planning du compte ne bouge pas', prevus(ALICE) == 2, prevus(ALICE))
r.check('au creneau suivant, plus d\'essai pour rien',
        a_prevenir() == ['nouveau-pc', 'sans-compte'], a_prevenir())
n = efface('sans-compte')
r.check('appareil sans compte : sa liste part avec lui, pas celle du compte',
        n == 1 and prevus(nom='sans-compte') == 0 and prevus(ALICE) == 2, [n, prevus(ALICE)])
r.check('appareil deja efface : rien de casse', efface('ancien-pc') == 0 and abonnes() == ['nouveau-pc'],
        abonnes())

print('[Et rien d\'autre]')
for nom, sql in (
        ('lire les cles d\'un appareil', 'select p256dh, auth from public.push_subs'),
        ('lire toute la table', 'select * from public.push_subs'),
        ('effacer en lisant le compte', 'delete from public.push_subs where user_id is null'),
        ('modifier un abonnement', 'update public.push_subs set user_id = null'),
        ('ajouter un abonnement', "insert into public.push_subs (endpoint, p256dh, auth) values (%s, %s, %s)"
         % (lit(adresse('x')), lit('p' * 87), lit('a' * 22))),
        ('lire le planning', 'select * from public.push_plan'),
        ('effacer le planning', 'delete from public.push_plan')):
    r.check('le serveur ne peut pas : ' + nom, refus('service_role', sql) == '42501', refus('service_role', sql))
for role, uid in (('anon', None), ('authenticated', ALICE)):
    for sql in ('select endpoint from public.push_subs', 'delete from public.push_subs',
                'delete from public.push_subs where endpoint = ' + lit(adresse('nouveau-pc'))):
        r.check('table fermee, %s : %s' % (role, ' '.join(sql.split(' ')[:5]).replace('public.', '')),
                refus(role, sql, uid) == '42501', refus(role, sql, uid))

print('[Relancer le fichier]')
abonne('ancien-pc', ALICE)
base.fichier(SQL[1])
r.check('relance sans rien perdre', abonnes() == ['ancien-pc', 'nouveau-pc'] and prevus(ALICE) == 2,
        [abonnes(), prevus(ALICE)])
r.check('le droit est toujours la', efface('ancien-pc') == 1 and abonnes() == ['nouveau-pc'], abonnes())


class F:
    errors = r.errors


n = r.end(F)
base.close()
raise SystemExit(1 if n else 0)
