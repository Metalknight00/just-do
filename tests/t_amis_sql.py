# @postgres
# La semaine entre amis, cote serveur : supabase/amis-semaine.sql execute sur
# un vrai PostgreSQL de ce PC, apres schema.sql et amis.sql. Qui voit quoi,
# deux appareils, changement de semaine, droits, compte supprime.
import datetime
import json
import os
from cdp import Report
from outils import ROOT
from outils_pg import Base, Pg, PgErreur, lit

r = Report()
r.errors = []
SQL = [os.path.join(ROOT, 'supabase', f) for f in ('schema.sql', 'amis.sql', 'amis-semaine.sql')]
base = Base()
adm = base.pg
# sur Supabase, c'est l'extension pgcrypto qui tire les codes au hasard
adm.q("create function extensions.gen_random_bytes(n integer) returns bytea language sql volatile as "
      "$$ select substring(uuid_send(gen_random_uuid()) from 1 for n) $$")
for f in SQL:
    base.fichier(f)
NOMS = {n: base.compte(n) for n in ('alice', 'bob', 'chloe', 'david')}
for n, u in NOMS.items():
    adm.q("insert into public.profiles (id, pseudo) values (%s, %s)" % (lit(u), lit(n.capitalize())))
AUJ = datetime.date.fromisoformat(adm.un('select current_date'))
LUNDI = AUJ - datetime.timedelta(AUJ.weekday())
I = (AUJ - LUNDI).days                       # rang du jour : lundi 0


class Client:
    def __init__(self, nom, role='authenticated'):
        self.pg, self.uid, self.role = Pg(base.port, 'authenticator'), NOMS.get(nom), role

    def q(self, sql):
        jeton = {'sub': self.uid, 'role': self.role} if self.uid else {'role': self.role}
        try:
            self.pg.q("begin; set local role %s; select set_config('request.jwt.claims', %s, true)"
                      % (self.role, lit(jeton)))
            v = self.pg.q(sql)
            self.pg.q('commit')
            return v
        except PgErreur:
            self.pg.q('rollback')
            raise

    def semaine(self, jours=0, lundi=LUNDI):
        """{pseudo: (jours de cette semaine ou None, est-ce moi)}"""
        L = self.q('select * from public.fr_week(%s, %s)' % (lit(str(lundi)), jours))
        self.lignes = L
        return {x['pseudo']: int(x['days']) if x['week_start'] == str(lundi) else None for x in L}


def refus(f):
    try:
        f()
        return 'accepte'
    except PgErreur as e:
        return e.message if e.code == 'P0001' else e.code


def ligne(nom):
    L = adm.q("select week_start, days from public.lb_friend_weeks where user_id = %s" % lit(NOMS[nom]))
    return (L[0]['week_start'], int(L[0]['days'])) if L else None


a, b, c, d = (Client(n) for n in NOMS)

print('[Sans ami]')
s = a.semaine(1)
r.check('une personne qui n\'utilise pas les amis ne laisse rien sur le serveur',
        s == {'Alice': None} and ligne('alice') is None, [s, ligne('alice')])
code = a.q('select public.fr_code() as c')[0]['c']
s = a.semaine(1)
r.check('avec un code ami : sa semaine est gardee', s == {'Alice': 1}, s)

print('[Entre amis]')
b.q('select public.fr_add(%s)' % lit(code))
c.q('select public.fr_add(%s)' % lit(code))
s = b.semaine(3 if I else 1)
r.check('Bob voit sa semaine et celle d\'Alice', s == {'Bob': 3 if I else 1, 'Alice': 1}, s)
r.check('sa propre ligne d\'abord, marquee', b.lignes[0]['pseudo'] == 'Bob' and
        [x['is_me'] for x in b.lignes] == ['t', 'f'], b.lignes)
s = a.semaine(1)
r.check('Alice voit Bob, et Chloe qui n\'a encore rien envoye',
        s == {'Alice': 1, 'Bob': 3 if I else 1, 'Chloe': None}, s)
r.check('Bob ne voit pas Chloe : elle n\'est pas dans ses amis', 'Chloe' not in b.semaine(0))
s = d.semaine(1)
r.check('David, sans ami, ne voit que son compte', s == {'David': None}, s)
r.check('date de l\'amitie et derniere visite donnees', a.lignes[1]['since'] and a.lignes[1]['seen_at'],
        a.lignes)

print('[Deux appareils]')
plein = (1 << (I + 1)) - 1
a.semaine(plein)
s = a.semaine(0)
r.check('un appareil en retard n\'efface pas les jours deja notes', s['Alice'] == plein, s)
s = a.semaine(127)
r.check('un jour pas encore arrive n\'est pas pris (demain au plus)',
        s['Alice'] == 127 & ((1 << (min(6, I + 1) + 1)) - 1), [I, s])

print('[D\'une semaine a l\'autre]')
adm.q("update public.lb_friend_weeks set week_start = %s, days = 127 where user_id = %s"
      % (lit(str(LUNDI - datetime.timedelta(7))), lit(NOMS['alice'])))
s = b.semaine(0)
r.check('la semaine derniere d\'une amie n\'est pas prise pour celle-ci', s['Alice'] is None, s)
s = a.semaine(1)
r.check('nouvelle semaine : on repart de zero', s['Alice'] == 1 and ligne('alice') ==
        (str(LUNDI), 1), [s, ligne('alice')])
if I >= 1:
    r.check('appareil reste sur une vieille semaine : refuse',
            refus(lambda: a.semaine(127, LUNDI - datetime.timedelta(7))) == 'bad_week')
else:
    a.semaine(127, LUNDI - datetime.timedelta(7))
    r.check('appareil encore a dimanche : la nouvelle semaine reste',
            ligne('alice') == (str(LUNDI), 1), ligne('alice'))
r.check('une ligne par personne, jamais plus', adm.un(
    'select count(*) from public.lb_friend_weeks') == '2', adm.q('select * from public.lb_friend_weeks'))

print('[Demandes de travers]')
r.check('une semaine qui ne commence pas un lundi : refusee', refus(
    lambda: a.semaine(1, LUNDI + datetime.timedelta(1))) == 'bad_week')
r.check('une semaine lointaine : refusee', refus(
    lambda: a.semaine(1, LUNDI + datetime.timedelta(14))) == 'bad_week')
r.check('sans date : refusee', refus(lambda: a.q('select * from public.fr_week(null, 1)')) == 'bad_week')
r.check('sans jours : rien de casse', refus(
    lambda: a.q('select * from public.fr_week(%s, null)' % lit(str(LUNDI)))) == 'accepte')

print('[Droits]')
anon = Client(None, 'anon')
r.check('sans compte : la fonction est interdite', refus(lambda: anon.semaine(1)) == '42501')
r.check('compte sans identite : refuse', refus(lambda: Client(None).semaine(1)) == 'not_logged_in')
for role, cl in (('sans compte', anon), ('avec un compte', a)):
    for quoi in ('select * from public.lb_friend_weeks', 'delete from public.lb_friend_weeks',
                 'update public.lb_friend_weeks set days = 127', 'truncate public.lb_friend_weeks',
                 "insert into public.lb_friend_weeks values (%s, %s, 127, now())"
                 % (lit(NOMS['david']), lit(str(LUNDI)))):
        r.check('table fermee, %s : %s' % (role, quoi.split(' ')[0]), refus(lambda: cl.q(quoi)) == '42501',
                refus(lambda: cl.q(quoi)))
r.check('protection par ligne active', adm.un(
    "select relrowsecurity from pg_class where oid = 'public.lb_friend_weeks'::regclass") == 't')
r.check('la fonction ne cherche rien hors de ses tables', 'search_path=""' in str(adm.un(
    "select array_to_string(proconfig, ',') from pg_proc where proname = 'fr_week'")),
    adm.un("select array_to_string(proconfig, ',') from pg_proc where proname = 'fr_week'"))

print('[Retirer un ami, supprimer son compte]')
b.q('select public.fr_remove(%s)' % lit(NOMS['alice']))
r.check('ami retire : sa semaine ne se voit plus', b.semaine(0).get('Alice', 'absent') == 'absent' and
        'Bob' not in a.semaine(0))
adm.q('delete from auth.users where id = %s' % lit(NOMS['bob']))
r.check('compte supprime : sa ligne part avec lui', ligne('bob') is None)

print('[Relancer le fichier]')
avant = ligne('alice')
base.fichier(SQL[2])
r.check('relance sans rien perdre', ligne('alice') == avant and a.semaine(0)['Alice'] == avant[1],
        [avant, ligne('alice')])
r.check('les fonctions des amis marchent toujours', len(a.q('select * from public.fr_list()')) == 2 and
        refus(lambda: a.q('select public.fr_post(1, 10, 2)')) == 'accepte')


class F:
    errors = r.errors


n = r.end(F)
base.close()
raise SystemExit(1 if n else 0)
