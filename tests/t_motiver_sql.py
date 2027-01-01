# @postgres
# Motiver un ami, cote serveur : supabase/motiver.sql execute sur un vrai
# PostgreSQL de ce PC, apres les autres fichiers. Qui peut prevenir qui, une
# fois par jour, jamais la nuit, le refus, et les autres rappels inchanges.
import os
from cdp import Report
from outils import ROOT
from outils_pg import Base, Pg, PgErreur, lit

r = Report()
r.errors = []
AVANT = [os.path.join(ROOT, 'supabase', f) for f in (
    'schema.sql', 'rappels.sql', 'rappels-planning.sql', 'amis.sql', 'amis-semaine.sql')]
MOTIVER = os.path.join(ROOT, 'supabase', 'motiver.sql')
base = Base()
adm = base.pg
adm.q("""create function extensions.gen_random_bytes(n integer) returns bytea language sql volatile as
  $$ select substring(uuid_send(gen_random_uuid()) from 1 for n) $$;
create schema if not exists vault;
create table vault.secrets (id uuid default gen_random_uuid(), name text unique, description text, secret text);
create view vault.decrypted_secrets as select name, secret as decrypted_secret from vault.secrets;
create function vault.create_secret(new_secret text, new_name text, new_description text) returns uuid
language sql as $$ insert into vault.secrets (name, description, secret)
  values (new_name, new_description, new_secret) returning id $$;""")
for f in AVANT:
    base.fichier(f)
NOMS = {n: base.compte(n) for n in ('alice', 'bob', 'chloe', 'david')}
QUI = {v: k for k, v in NOMS.items()}
for n, u in NOMS.items():
    adm.q("insert into public.profiles (id, pseudo) values (%s, %s)" % (lit(u), lit(n.capitalize())))
api = Pg(base.port, 'authenticator')
# un fuseau ou il est entre 12 h et 13 h, un autre entre 2 h et 3 h (UTC+14 a -12)
H = int(adm.un("select extract(hour from now() at time zone 'UTC')::integer"))


def fuseau(heure):
    d = (heure - H) % 24
    d = d - 24 if d > 14 else d
    return 'Etc/GMT%+d' % -d if d else 'UTC'


def appel(role, sql, uid=None):
    jeton = {'role': role, 'sub': uid} if uid else {'role': role}
    try:
        api.q("begin; set local role %s; select set_config('request.jwt.claims', %s, true)" % (role, lit(jeton)))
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
        return e.message if e.code == 'P0001' else e.code


def adresse(nom):
    return 'https://fcm.googleapis.com/fcm/send/' + nom


def abonne(nom, qui, tz):
    appel('authenticated', "select public.push_setup(%s, %s, %s, %s, 'fr', null, 0, null, null, false, 0, '{}')" % (
        lit(adresse(nom)), lit('p' * 87), lit('a' * 22), lit(tz)), NOMS[qui])
    adm.q('update public.push_subs set tz = %s where endpoint = %s' % (lit(tz), lit(adresse(nom))))


def motive(de, *a):
    L = appel('authenticated', 'select * from public.fr_nudge(array[%s]::uuid[])' % ','.join(lit(NOMS[x]) for x in a), NOMS[de])
    return {QUI[x['user_id']]: (x['status'], x['kind']) for x in L}


def envois():
    return sorted((x['endpoint'].split('/')[-1], x['kind'], x['type'], x['title'])
                  for x in appel('service_role', 'select * from public.push_due()'))


def oublie():
    adm.q('delete from public.lb_nudges')


code = appel('authenticated', 'select public.fr_code() as c', NOMS['alice'])[0]['c']
for n in ('bob', 'chloe'):
    appel('authenticated', 'select public.fr_add(%s)' % lit(code), NOMS[n])
MIDI, NUIT = fuseau(12), fuseau(2)

print('[Les rappels d\'avant ne changent pas]')
abonne('pc', 'bob', MIDI)
abonne('tel', 'bob', MIDI)
adm.q("insert into public.push_plan (user_id, key, at, ends, kind, title, created_at) values (%s, 'maths', now() - interval "
      "'1 minute', now() + interval '1 hour', 'prod', 'Maths', now() - interval '2 hours')" % lit(NOMS['bob']))
PRET = ("update public.push_subs set plan_on = true, plan_last = now() - interval '1 hour', remind_hour = extract(hour from "
        "now() at time zone tz), streak = 3, last_active = (now() at time zone tz)::date - 1, last_sent = null, "
        "timer_end = now(), timer_kind = 'focus', test_at = now(), goal_hour = extract(hour from now() at time zone tz), "
        "last_goal = null")
adm.q(PRET + ", plan_kinds = '{prod}'")
ancien = envois()
base.fichier(MOTIVER)
adm.q(PRET)
neuf = envois()
r.check('planning, minuteur, serie, matin et test : memes envois', ancien == neuf and {x[1] for x in neuf} >= {
    'plan', 'focus', 'serie', 'voeu', 'test'}, neuf)
r.check('pris une seule fois', envois() == [], envois())
adm.q("update public.push_subs set plan_on = false, remind_hour = null, goal_hour = null, last_active = null; "
      "delete from public.push_plan")

print('[Motiver]')
x = motive('alice', 'bob')
r.check('Bob n\'a rien fait : motive', x == {'bob': ('sent', 'go')}, x)
x = motive('alice', 'bob')
r.check('une seule fois par jour', x == {'bob': ('already', None)}, x)
r.check('le programme du serveur voit qu\'il y a un envoi', appel('service_role', 'select public.push_has_due() as x')[0]['x'] == 't')
x = envois()
r.check('une notification sur chacun de ses appareils, avec le nom d\'Alice', x == [
    ('pc', 'ami', 'go', 'Alice'), ('tel', 'ami', 'go', 'Alice')], x)
r.check('... et plus rien ensuite', envois() == [] and appel('service_role', 'select public.push_has_due() as x')[0]['x'] == 'f')
oublie()
j = "(now() at time zone %s)::date" % lit(MIDI)
adm.q("insert into public.lb_friend_weeks (user_id, week_start, days) values (%s, %s - (extract(isodow from %s)::integer - 1), "
      "1 << (extract(isodow from %s)::integer - 1))" % (lit(NOMS['bob']), j, j, j))
x = motive('alice', 'bob')
r.check('Bob a fait sa journee : felicite', x == {'bob': ('sent', 'bravo')}, x)
envois()
oublie()
adm.q("update public.lb_friend_weeks set week_start = week_start - 7")
x = motive('alice', 'bob')
r.check('le meme jour de la semaine d\'avant ne compte pas', x == {'bob': ('sent', 'go')}, x)
adm.q("update public.lb_nudges set created_at = now() - interval '11 minutes'")
r.check('serveur en panne 11 minutes : trop tard, rien n\'arrive', envois() == [])
oublie()

print('[Qui, quand]')
x = motive('bob', 'chloe', 'david', 'bob')
r.check('pas un ami (ni soi-meme) : rien', x == {}, x)
x = motive('alice', 'chloe', 'bob', 'bob')
r.check('Chloe n\'a pas de rappels : on le sait, Bob est prevenu une fois', x == {
    'chloe': ('off', None), 'bob': ('sent', 'go')}, x)
abonne('chloe', 'chloe', NUIT)
x = motive('alice', 'chloe')
r.check('il est 2 h chez Chloe : pas de notification', x == {'chloe': ('night', None)}, x)
for h, voulu in ((8, 'sent'), (21, 'sent'), (22, 'night'), (7, 'night')):
    oublie()
    adm.q("update public.push_subs set tz = %s where endpoint = %s" % (lit(fuseau(h)), lit(adresse('chloe'))))
    x = motive('alice', 'chloe')['chloe'][0]
    r.check('%d h chez elle : %s' % (h, voulu), x == voulu, x)
oublie()
adm.q("update public.push_subs set tz = %s, fail_until = now() + interval '1 hour' where endpoint = %s" % (
    lit(MIDI), lit(adresse('chloe'))))
r.check('son service de notifications est en panne : on ne dit pas que c\'est parti', motive('alice', 'chloe')['chloe'][0] == 'off')
adm.q("update public.push_subs set fail_until = null")

print('[Refuser]')
v = lambda a: appel('authenticated', 'select public.fr_nudge_on(%s) as x' % a, NOMS['chloe'])[0]['x']
r.check('accepte par defaut', v('null') == 't')
r.check('refuse, et c\'est garde', v('false') == 'f' and v('null') == 'f' and v('false') == 'f')
x = motive('alice', 'chloe')
r.check('meme reponse que sans rappels : on ne dit pas qu\'elle refuse', x == {'chloe': ('off', None)}, x)
r.check('accepte de nouveau', v('true') == 't' and motive('alice', 'chloe')['chloe'][0] == 'sent')

print('[Droits]')
for role, uid in (('anon', None), ('authenticated', NOMS['alice'])):
    for t in ('lb_nudges', 'lb_nudge_off'):
        for s in ('select * from public.%s', 'delete from public.%s'):
            r.check('%s : %s refuse' % (role, s % t), refus(role, s % t, uid) == '42501')
    for f in ('push_due()', 'push_due_list()'):
        r.check('%s : %s refuse' % (role, f), refus(role, 'select * from public.' + f, uid) == '42501')
for f in ("fr_nudge('{}')", 'fr_nudge_on(null)'):
    r.check('sans compte : %s refuse' % f, refus('anon', 'select public.' + f) == '42501')
r.check('100 personnes au plus', refus('authenticated', "select public.fr_nudge(array_fill(%s::uuid, array[101]))" % lit(
    NOMS['bob']), NOMS['alice']) == 'too_many')

print('[Relancer, menage, compte supprime]')
n = adm.un('select count(*) from public.lb_nudges')
base.fichier(MOTIVER)
r.check('relance sans rien perdre', adm.un('select count(*) from public.lb_nudges') == n and n != '0', n)
adm.q("update public.lb_nudges set day = day - 20")
motive('alice', 'bob')
x = adm.un("select count(*) from public.lb_nudges where day < current_date - 7")
r.check('les envois de plus d\'une semaine sont effaces', x == '0', x)
v('false')
adm.q('delete from auth.users where id in (%s, %s)' % (lit(NOMS['bob']), lit(NOMS['chloe'])))
x = adm.un('select (select count(*) from public.lb_nudges) + (select count(*) from public.lb_nudge_off)')
r.check('compte supprime : plus aucune trace', x == '0', x)


class F:
    errors = r.errors


n = r.end(F)
base.close()
raise SystemExit(1 if n else 0)
