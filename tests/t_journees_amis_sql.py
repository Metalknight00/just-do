# @postgres
# Les journees reussies entre amis, cote serveur : supabase/journees-amis.sql
# execute sur un vrai PostgreSQL de ce PC, sur une base qui sert deja. Qui voit
# quoi, qui peut dire non, un appareil reste sur l'ancienne version, droits.
import datetime
import os
from cdp import Report
from outils import ROOT
from outils_pg import Base, Pg, PgErreur, lit

r = Report()
r.errors = []
AVANT = [os.path.join(ROOT, 'supabase', f) for f in ('schema.sql', 'amis.sql', 'amis-semaine.sql')]
NEUF = os.path.join(ROOT, 'supabase', 'journees-amis.sql')
base = Base()
adm = base.pg
adm.q("create function extensions.gen_random_bytes(n integer) returns bytea language sql volatile as "
      "$$ select substring(uuid_send(gen_random_uuid()) from 1 for n) $$")
for f in AVANT:
    base.fichier(f)
NOMS = {n: base.compte(n) for n in ('alice', 'bob', 'chloe', 'david')}
for n, u in NOMS.items():
    adm.q("insert into public.profiles (id, pseudo) values (%s, %s)" % (lit(u), lit(n.capitalize())))
AUJ = datetime.date.fromisoformat(adm.un('select current_date'))
LUNDI = AUJ - datetime.timedelta(AUJ.weekday())
AVANT_LUNDI = LUNDI - datetime.timedelta(7)
I = (AUJ - LUNDI).days                       # rang du jour : lundi 0
PLEIN = (1 << (I + 1)) - 1                   # tous les jours jusqu'a aujourd'hui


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

    def ancien(self, jours=0, lundi=LUNDI):
        """Une version du site d'avant : fr_week."""
        return self.q('select * from public.fr_week(%s, %s)' % (lit(str(lundi)), jours))

    def etoiles(self, jours=0, gagnes=None, lundi=LUNDI):
        """{pseudo: (jours, journees reussies)}, None : ne les montre pas."""
        L = self.q('select * from public.fr_week_wins(%s, %s, %s)' % (lit(str(lundi)), jours, lit(gagnes)))
        self.lignes = L
        n = lambda v: None if v is None else int(v)
        return {x['pseudo']: (n(x['days']), n(x['wins'])) for x in L}

    def montre(self, oui=None):
        return self.q('select public.fr_wins_on(%s) as v' % ('null' if oui is None else str(oui).lower()))[0]['v'] == 't'


def refus(f):
    try:
        f()
        return 'accepte'
    except PgErreur as e:
        return e.message if e.code == 'P0001' else e.code


def ligne(nom):
    L = adm.q("select week_start, days, wins, wins_week from public.lb_friend_weeks where user_id = %s" % lit(NOMS[nom]))
    return (L[0]['week_start'], int(L[0]['days']), int(L[0]['wins']), L[0]['wins_week']) if L else None


a, b, c, d = (Client(n) for n in NOMS)

print('[Une base qui sert deja]')
code = a.q('select public.fr_code() as c')[0]['c']
b.q('select public.fr_add(%s)' % lit(code))
a.ancien(PLEIN)
b.ancien(1)
sait = lambda: adm.un("select md5(pg_get_functiondef('public.fr_week(date, integer)'::regprocedure))")
f0, l0 = sait(), a.ancien(0)
base.fichier(NEUF)
r.check('fr_week n\'a pas change d\'une lettre', sait() == f0)
r.check('... et repond pareil', [(x['pseudo'], x['days'], x['week_start']) for x in a.ancien(0)] ==
        [(x['pseudo'], x['days'], x['week_start']) for x in l0], [l0, a.ancien(0)])
r.check('les semaines deja notees sont gardees, sans etoile', ligne('alice') == (str(LUNDI), PLEIN, 0, None) and
        ligne('bob') == (str(LUNDI), 1, 0, None), [ligne('alice'), ligne('bob')])

print('[Entre amis]')
s = a.etoiles(PLEIN, 1)
r.check('Alice donne son lundi reussi ; Bob n\'a encore rien dit', s == {'Alice': (PLEIN, 1), 'Bob': (1, 0)}, s)
s = b.etoiles(1, 1)
r.check('Bob voit l\'etoile d\'Alice, et la sienne', s == {'Bob': (1, 1), 'Alice': (PLEIN, 1)}, s)
r.check('les memes colonnes que fr_week, et « wins » a la fin', list(b.lignes[0]) == list(l0[0]) + ['wins'], list(b.lignes[0]))
r.check('sa propre ligne d\'abord', [x['is_me'] for x in b.lignes] == ['t', 'f'])
s = a.etoiles(0, 127)
r.check('pas d\'etoile sans jour fait, ni sur un jour a venir', s['Alice'] == (PLEIN, PLEIN) and ligne('alice')[2] == PLEIN, [I, s])
s = a.etoiles(0, 0)
r.check('tache decochee : l\'etoile s\'en va, le jour reste', s['Alice'] == (PLEIN, 0), s)
a.etoiles(0, 1)
s = a.etoiles(0)
r.check('rien a dire : rien ne change', s['Alice'] == (PLEIN, 1), s)
s = d.etoiles(1, 1)
r.check('David, sans ami : rien n\'est garde pour lui', s == {'David': (None, 0)} and ligne('david') is None, [s, ligne('david')])
r.check('Chloe n\'est amie avec personne : elle ne voit qu\'elle', list(c.etoiles(1, 1)) == ['Chloe'])

print('[Un appareil reste sur l\'ancienne version]')
a.ancien(1)
r.check('il n\'efface pas les etoiles', ligne('alice') == (str(LUNDI), PLEIN, 1, str(LUNDI)), ligne('alice'))
adm.q("update public.lb_friend_weeks set week_start = %s, days = 127, wins = 127, wins_week = %s where user_id = %s"
      % (lit(str(AVANT_LUNDI)), lit(str(AVANT_LUNDI)), lit(NOMS['alice'])))
a.ancien(1)
s = b.etoiles(1, 1)
r.check('il ouvre la semaine : celles de la semaine d\'avant n\'y passent pas', s['Alice'] == (1, 0), [s, ligne('alice')])
s = a.etoiles(1, 1)
r.check('... et la nouvelle version reprend normalement', s['Alice'] == (1, 1) and ligne('alice')[3] == str(LUNDI), [s, ligne('alice')])
r.check('une ligne par personne, jamais plus', adm.un('select count(*) from public.lb_friend_weeks') == '2')

print('[Dire non]')
r.check('au depart, c\'est oui', a.montre() and adm.un('select count(*) from public.lb_wins_off') == '0')
r.check('non : la reponse le dit', a.montre(False) is False and a.montre() is False)
r.check('... et ce qui etait garde est efface tout de suite', ligne('alice') == (str(LUNDI), 1, 0, None), ligne('alice'))
s = b.etoiles(1, 1)
r.check('Bob voit ses jours, plus ses journees reussies', s['Alice'] == (1, None), s)
s = a.etoiles(1, 1)
r.check('un autre appareil d\'Alice en envoie encore : rien n\'est note', s['Alice'] == (1, None) and ligne('alice')[2:] == (0, None),
        [s, ligne('alice')])
r.check('elle voit toujours celles de Bob', s['Bob'] == (1, 1), s)
a.montre(False)
r.check('deux fois non : pareil', adm.un('select count(*) from public.lb_wins_off') == '1')
r.check('oui : elle peut les redonner', a.montre(True) is True and b.etoiles(0)['Alice'] == (1, 0) and
        a.etoiles(1, 1)['Alice'] == (1, 1) and b.etoiles(0)['Alice'] == (1, 1), ligne('alice'))
r.check('le choix de l\'une ne change rien pour l\'autre', b.montre() is True)

print('[Demandes de travers]')
r.check('une semaine qui ne commence pas un lundi : refusee', refus(
    lambda: a.etoiles(1, 1, LUNDI + datetime.timedelta(1))) == 'bad_week')
r.check('une semaine lointaine : refusee, meme sans etoile', refus(
    lambda: a.etoiles(1, None, LUNDI + datetime.timedelta(14))) == 'bad_week')
s = a.etoiles(1, -1)
r.check('un nombre negatif ne casse rien', s['Alice'] == (1, 1), s)
s = a.etoiles(1, 2147483646)
r.check('un nombre enorme non plus', s['Alice'][1] in (0, 1), s)
r.check('sans jours : rien de casse', refus(
    lambda: a.q('select * from public.fr_week_wins(%s, null, null)' % lit(str(LUNDI)))) == 'accepte')

print('[Droits]')
anon = Client(None, 'anon')
r.check('sans compte : les deux fonctions sont interdites', refus(lambda: anon.etoiles(1, 1)) == '42501' and
        refus(lambda: anon.montre()) == '42501')
r.check('compte sans identite : refuse', refus(lambda: Client(None).etoiles(1, 1)) == 'not_logged_in' and
        refus(lambda: Client(None).montre(False)) == 'not_logged_in')
for role, cl in (('sans compte', anon), ('avec un compte', a)):
    for quoi in ('select * from public.lb_wins_off', 'delete from public.lb_wins_off', 'truncate public.lb_wins_off',
                 'insert into public.lb_wins_off values (%s)' % lit(NOMS['bob']),
                 'select wins from public.lb_friend_weeks', 'update public.lb_friend_weeks set wins = 127'):
        r.check('tables fermees, %s : %s' % (role, ' '.join(quoi.split(' ')[:2])), refus(lambda: cl.q(quoi)) == '42501',
                refus(lambda: cl.q(quoi)))
r.check('protection par ligne active', adm.un(
    "select relrowsecurity from pg_class where oid = 'public.lb_wins_off'::regclass") == 't')
conf = adm.q("select proname, array_to_string(proconfig, ',') as c from pg_proc where proname in ('fr_week_wins', 'fr_wins_on')")
r.check('les fonctions ne cherchent rien hors de leurs tables', len(conf) == 2 and
        all('search_path=""' in str(x['c']) for x in conf), conf)

print('[Relancer le fichier, retirer un ami, supprimer un compte]')
a.montre(False)
avant = (ligne('alice'), ligne('bob'))
base.fichier(NEUF)
r.check('relance sans rien perdre, et un non reste un non', (ligne('alice'), ligne('bob')) == avant and a.montre() is False,
        [avant, ligne('alice'), ligne('bob')])
b.q('select public.fr_remove(%s)' % lit(NOMS['alice']))
r.check('ami retire : plus rien ne se voit', 'Alice' not in b.etoiles(0) and 'Bob' not in a.etoiles(0))
adm.q('delete from auth.users where id = %s' % lit(NOMS['alice']))
r.check('compte supprime : sa semaine et son choix partent avec lui', ligne('alice') is None and
        adm.un('select count(*) from public.lb_wins_off') == '0')


class F:
    errors = r.errors


n = r.end(F)
base.close()
raise SystemExit(1 if n else 0)
