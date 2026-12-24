# @postgres
# Synchro des cartes, cote serveur : supabase/cartes.sql execute sur un vrai
# PostgreSQL de ce PC. Droits, comptes separes, fusion, envois repetes ou
# simultanes, pages, limites, compte supprime.
import json
import os
import threading
import time
from cdp import Report
from outils import ROOT
from outils_pg import Base, Pg, PgErreur, lit

r = Report()
r.errors = []
base = Base(os.path.join(ROOT, 'supabase', 'cartes.sql'))
adm = base.pg
A, B = base.compte('alice'), base.compte('bob')
T = 1_800_000_000_000            # une date quelconque, en ms


def ici():
    return int(time.time() * 1000)


class Client:
    """Un appareil : comme le serveur web de Supabase, il prend le role
    « authenticated » et l'identite du compte pour chaque demande."""

    def __init__(self, uid, role='authenticated'):
        self.pg, self.uid, self.role = Pg(base.port, 'authenticator'), uid, role

    def sql(self, q):
        jeton = {'sub': self.uid, 'role': self.role} if self.uid else {'role': self.role}
        try:
            self.pg.q("begin; set local role %s; set local statement_timeout = '8s'; "
                      "select set_config('request.jwt.claims', %s, true)" % (self.role, lit(jeton)))
            v = self.pg.un(q)
            self.pg.q('commit')
            return v
        except PgErreur:
            self.pg.q('rollback')
            raise

    def brut(self, p):
        return json.loads(self.sql('select public.fc_synchro(%s::jsonb)' % lit(p)))

    def synchro(self, depuis=0, **k):
        return self.brut(dict({'v': 1, 'pour': self.uid, 'heure': ici(), 'depuis': depuis}, **k))


def refus(f):
    try:
        f()
        return 'accepte'
    except PgErreur as e:
        return e.message if e.code == 'P0001' else e.code


def paquet(n, ts=T, **k):
    return dict({'id': 'd_paquet%04d' % n, 'ts': ts, 'del': 0, 'cr': T, 'name': 'Paquet %d' % n,
                 'subj': '', 'chap': '', 'tx': 0, 'ex': ''}, **k)


def carte(n, ts=T, **k):
    return dict({'id': 'c_carte%05d' % n, 'ts': ts, 'del': 0, 'cr': T, 'k': 'd_paquet0001', 'n': n,
                 'q': 'Q%d' % n, 'a': 'R%d' % n, 'tm': 0, 'st': 0, 'step': 0, 's': 0, 'd': 0, 'due': 0,
                 'last': 0, 'reps': 0, 'laps': 0, 'h': {}}, **k)


def ligne(id_, uid=A, table='fc_cartes'):
    return adm.json("select to_jsonb(t) - 'user_id' from public.%s t where user_id=%s and id=%s"
                    % (table, lit(uid), lit(id_)))


def numero(uid=A):
    return int(adm.un('select rev from public.fc_comptes where user_id=%s' % lit(uid)))


# ==========================================================================
print('[Qui peut faire quoi]')
a, b = Client(A), Client(B)
x = a.synchro(paquets=[paquet(1)], cartes=[carte(1), carte(2)])
r.check('premier envoi', x['rev'] == 1 and x['suite'] is False and x['paquets'] == [] and x['cartes'] == [], x)
r.check('sans compte : refuse', refus(lambda: Client(None, 'anon').brut(
    {'v': 1, 'pour': A, 'heure': ici(), 'depuis': 0})) == '42501')
r.check('connecte sans identite : refuse', refus(lambda: Client(None).brut(
    {'v': 1, 'pour': A, 'heure': ici()})) == 'not_logged_in')
r.check('Bob ne peut pas demander pour Alice', refus(lambda: b.brut(
    {'v': 1, 'pour': A, 'heure': ici(), 'depuis': 0})) == 'autre_compte')
r.check('ni sans dire pour qui', refus(lambda: b.brut({'v': 1, 'heure': ici()})) == 'autre_compte')
x = b.synchro()
r.check('Bob ne recoit rien d\'Alice', x['cartes'] == [] and x['paquets'] == [] and x['rev'] == 0, x)
b.synchro(paquets=[paquet(1, T + 5, name='A Bob')], cartes=[carte(1, T + 5, q='bob', **{'del': T})])
x = a.synchro(1)
r.check('memes identifiants chez Bob : rien ne change chez Alice', x['cartes'] == [] and
        ligne('c_carte00001')['q'] == 'Q1' and ligne('d_paquet0001', A, 'fc_paquets')['name'] == 'Paquet 1' and
        ligne('c_carte00001', B)['q'] == 'bob', x)
ko = []
for role in ('anon', 'authenticated'):
    c = Client(B, role)
    for t in ('fc_comptes', 'fc_paquets', 'fc_cartes'):
        for q in ('select count(*) from public.%s', 'delete from public.%s', 'truncate public.%s',
                  'update public.%s set rev = 9', 'insert into public.%s (user_id) values (gen_random_uuid())'):
            if refus(lambda: c.sql(q % t)) != '42501':
                ko.append((role, q % t))
        for d in ('select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger', 'maintain'):
            if adm.un("select has_table_privilege('%s', 'public.%s', '%s')" % (role, t, d)) != 'f':
                ko.append((role, t, d))
r.check('tables : aucun acces direct, meme pour lire ses cartes (48 droits)', not ko, ko)
r.check('protection par ligne active partout', adm.un(
    "select bool_and(relrowsecurity) from pg_class where relname in ('fc_comptes','fc_paquets','fc_cartes')") == 't')
x = adm.q("select proname, prosecdef, proconfig::text as c, has_function_privilege('anon', oid, 'execute') as an, "
          "has_function_privilege('authenticated', oid, 'execute') as au from pg_proc where proname like 'fc!_%' escape '!'")
r.check('une seule porte, fermee aux inconnus', len(x) == 1 and x[0]['an'] == 'f' and x[0]['au'] == 't' and
        'search_path=""' in x[0]['c'].replace('\\', ''), x)

# ==========================================================================
print('[Les nombres reviennent exactement]')
s, d = 12.345678901234567, 0.30000000000000004 + 5
a.synchro(1, cartes=[carte(3, st=2, s=s, d=d, due=T + 86400000, last=T, reps=7, laps=1, tm=T,
                           h={'mxyz': '3 1200 4 0 1'})])
x = Client(A).synchro(0)
c = {y['id']: y for y in x['cartes']}['c_carte00003']
r.check('memes decimales, memes champs', c['s'] == s and c['d'] == d and
        c == dict(carte(3), st=2, s=s, d=d, due=T + 86400000, last=T, reps=7, laps=1, tm=T,
                  h={'mxyz': '3 1200 4 0 1'}), c)
r.check('ni compte ni numero dans la reponse', all('user_id' not in y and 'rev' not in y
                                                   for y in x['cartes'] + x['paquets']))

# ==========================================================================
print('[Deux versions de la meme carte]')
rev = x['rev']
vieux = ligne('c_carte00003')
MEM = ('tm', 'st', 'step', 's', 'd', 'due', 'last', 'reps', 'laps')
TXT = ('ts', 'del', 'k', 'n', 'q', 'a')
n = carte(3, T + 10, q='corrigee', a='mieux', tm=T - 10, st=1, s=1, d=1, due=5, last=5, reps=1)
a.synchro(rev, cartes=[n])
l = ligne('c_carte00003')
r.check('texte plus recent, memoire plus ancienne : chacun garde le bon', l['q'] == 'corrigee' and
        all(l[k] == n[k] for k in TXT) and all(l[k] == vieux[k] for k in MEM), l)
n = carte(3, T, q='vieux', tm=T + 20, st=3, step=0, s=2.5, d=6, due=T + 99, last=T + 20, reps=8, laps=2,
          h={'mzzz': '1 900 0 600000 0', '-mxyz': 1})
a.synchro(rev + 1, cartes=[n])
l2 = ligne('c_carte00003')
r.check('... et l\'inverse', all(l2[k] == l[k] for k in TXT) and all(l2[k] == n[k] for k in MEM), l2)
r.check('les reponses s\'ajoutent, sans se remplacer', l2['h'] == {
    'mxyz': '3 1200 4 0 1', 'mzzz': '1 900 0 600000 0', '-mxyz': 1}, l2['h'])
x = a.synchro(rev + 2, cartes=[carte(3, T + 10, q='egalite', tm=T + 20, s=99, h={'mxyz': '4 1 1 1 1'})])
r.check('a egalite, le serveur garde la sienne ; rien ne bouge', ligne('c_carte00003') == l2 and
        x['rev'] == rev + 2, x)
x = Client(A).synchro(rev)
r.check('l\'autre appareil recoit la ligne reunie, une fois', len(x['cartes']) == 1 and
        x['cartes'][0] == {k: v for k, v in l2.items() if k != 'rev'}, x['cartes'])
n = dict(carte(3, T + 10, q='egalite', a='egalite', k='d_paquet0009', tm=T + 30, st=2, step=1, s=7.5, d=4,
               due=T + 5, last=T + 30, reps=9, laps=1), **{'n': 99, 'del': 5})
a.synchro(numero(), cartes=[n])
l3 = ligne('c_carte00003')
r.check('meme date de texte, memoire plus recente : son texte, la nouvelle memoire', all(
    l3[k] == l2[k] for k in TXT) and all(l3[k] == n[k] for k in MEM), l3)
n = carte(3, T + 11, q='apres', tm=T + 30, st=1, s=1, d=1, due=1, last=1, reps=1, laps=0)
a.synchro(numero(), cartes=[n])
l2 = ligne('c_carte00003')
r.check('... et l\'inverse', all(l2[k] == n[k] for k in TXT) and all(l2[k] == l3[k] for k in MEM), l2)
p = paquet(1, T + 5, name='Renomme', tx=T + 1, ex='ex_un')
a.synchro(numero(), paquets=[p])
a.synchro(numero(), paquets=[paquet(1, T, name='vieux', tx=T + 9, ex='ex_deux')])
l = ligne('d_paquet0001', A, 'fc_paquets')
r.check('paquet : le nom et le controle ont chacun leur date', l['name'] == 'Renomme' and
        l['ex'] == 'ex_deux' and l['ts'] == T + 5 and l['tx'] == T + 9, l)
a.synchro(numero(), cartes=[carte(2, T + 1, **{'del': T + 1})])
a.synchro(numero(), cartes=[carte(2, T, tm=T + 50, st=1, s=1, d=5, due=T, last=T, reps=1)])
l = ligne('c_carte00002')
r.check('supprimee ici, revisee la-bas : reste supprimee, la revision est gardee', l['del'] == T + 1 and
        l['tm'] == T + 50, l)
a.synchro(numero(), cartes=[carte(2, T + 2, q='de retour')])
r.check('supprimee ici, corrigee plus tard la-bas : elle revient', ligne('c_carte00002')['del'] == 0)

# ==========================================================================
print('[Reglages et jours de serie]')
o = lambda n, ts: {'neuves': n, 'ret': 0.9, 'plus': {'j': 0, 'n': 0}, 'ts': ts}
rev = a.synchro(0)['rev']
a.synchro(rev, opts=o(7, T), jours=['2027-01-04', '2027-01-02'])
x = Client(A).synchro(rev, opts=o(5, T - 1), jours=['2027-01-03', '2027-01-04'])
r.check('reglages : les plus recents ; jours : recus', x['opts'] == o(7, T) and
        x['jours'] == ['2027-01-02', '2027-01-04'], x)
x2 = Client(A).synchro(0)
r.check('jours reunis, sans doublon, dans l\'ordre', x2['jours'] == ['2027-01-02', '2027-01-03', '2027-01-04'] and
        x2['opts'] == o(7, T), x2['jours'])
x = a.synchro(x2['rev'], opts=o(7, T), jours=['2027-01-03'])
r.check('deja connus : rien de neuf, rien de renvoye', x['rev'] == x2['rev'] and 'opts' not in x and
        'jours' not in x, x)

# ==========================================================================
print('[Le meme envoi deux fois]')
etat = lambda u: (adm.json("select jsonb_agg(to_jsonb(t) order by id) from public.fc_cartes t where user_id=%s" % lit(u)),
                  adm.json("select jsonb_agg(to_jsonb(t) order by id) from public.fc_paquets t where user_id=%s" % lit(u)),
                  adm.json("select to_jsonb(t) from public.fc_comptes t where user_id=%s" % lit(u)))
rev = a.synchro(0)['rev']
envoi = dict(paquets=[paquet(2)], cartes=[carte(i, T, k='d_paquet0002', h={'aa': '3 1 1 0 1'}) for i in range(10, 40)],
             opts=o(9, T + 1), jours=['2027-01-09'])
x1 = a.synchro(rev, **envoi)
e1 = etat(A)
x2 = a.synchro(rev, **envoi)          # la reponse s'est perdue : l'appareil recommence
r.check('la reponse perdue, l\'envoi recommence : rien ne change', etat(A) == e1 and x2['rev'] == x1['rev'])
r.check('... et l\'appareil retrouve ses propres lignes, identiques', len(x2['cartes']) == 30 and
        sorted(x2['cartes'], key=lambda y: y['id']) == envoi['cartes'])
poids = adm.un("select sum(200 + octet_length(q) + octet_length(a) + octet_length(h::text)) from "
               "public.fc_cartes where user_id=%s" % lit(A))
r.check('la place comptee est la place prise', str(e1[2]['octets']) == poids, (e1[2]['octets'], poids))

# ==========================================================================
print('[Tout ou rien, lignes abimees]')
e1 = etat(A)
rev = e1[2]['rev']
mauvais = {
    'texte vide': carte(50, q=''), 'texte trop long': carte(50, a='x' * 10001),
    'identifiant': carte(50, id='<script>'), 'paquet inconnu du format': carte(50, k='x'),
    'champ absent': {k: v for k, v in carte(50).items() if k != 'q'}, 'etat': carte(50, st=9),
    'date en texte': carte(50, ts='demain'), 'historique': carte(50, h=[1, 2]),
    'nombre a virgule': dict(carte(50), n=1.5)}
ko = [k for k, v in mauvais.items() if refus(lambda: a.synchro(rev, cartes=[carte(51), v])) in ('accepte',)]
r.check('une ligne illisible : tout l\'envoi est refuse', not ko and etat(A) == e1, ko)
ko = [k for k, v in {'nom vide': paquet(9, name=''), 'nom long': paquet(9, name='x' * 81),
                     'controle': paquet(9, ex='nimporte')}.items()
      if refus(lambda: a.synchro(rev, paquets=[v])) == 'accepte']
r.check('... pareil pour un paquet', not ko and etat(A) == e1, ko)
x = {'jour impossible': dict(jours=['2027-02-31']), 'reglages enormes': dict(opts={'ts': T + 99, 'x': 'y' * 600}),
     'liste qui n\'en est pas une': dict(cartes={'a': 1}), 'deux fois la meme': dict(cartes=[carte(60), carte(60)])}
ko = [k for k, v in x.items() if refus(lambda: a.synchro(rev, **v)) == 'accepte']
r.check('... pour les jours et les reglages', not ko and etat(A) == e1, ko)
r.check('autre version du dialogue : refusee', refus(lambda: a.brut(
    {'v': 2, 'pour': A, 'heure': ici(), 'depuis': 0})) == 'version')
emo = 'e\u0301 \U0001f600 \u6f22 <b>&"\\ \n\t fin'
a.synchro(rev, cartes=[carte(52, q=emo, a='\U0001f600' * 5000)])
r.check('accents, emojis, guillemets : intacts', ligne('c_carte00052')['q'] == emo and
        len(ligne('c_carte00052')['a']) == 5000)

print('[Heure de l\'appareil]')
e1 = etat(A)
for dec, nom in ((11 * 60000, 'avance de 11 min'), (-11 * 60000, 'retard de 11 min'), (-ici(), 'aucune heure')):
    x = a.brut({'v': 1, 'pour': A, 'heure': ici() + dec, 'depuis': rev, 'cartes': [carte(53)]})
    r.check(nom + ' : rien n\'est melange', list(x) == ['horloge'] and abs(x['horloge'] - ici()) < 5000 and
            etat(A) == e1, x)
x = a.brut({'v': 1, 'pour': A, 'heure': ici() + 9 * 60000, 'depuis': rev})
r.check('9 min d\'ecart : accepte', 'rev' in x)
x = a.synchro(e1[2]['rev'] + 1)
r.check('l\'appareil en sait plus que le serveur : tout renvoyer', x == {'recommence': True}, x)

# ==========================================================================
print('[Beaucoup de cartes, par pages]')
C = base.compte('claire')
c = Client(C)
t0, rev = time.time(), 0
c.synchro(0, paquets=[paquet(1)])
rev = 1
for i in range(0, 10000, 500):
    x = c.synchro(rev, cartes=[carte(j, T + j, a='R' * 200, h={'k%d' % z: '3 4200 12 0 0' for z in range(10)})
                               for j in range(i, i + 500)])
    rev = x['rev']
t1 = time.time() - t0
r.check('10 000 cartes et 100 000 reponses envoyees en 20 fois', rev == 21 and x['suite'] is False, '%.1f s' % t1)
d, recu, pages, t0, durees = 0, {}, 0, time.time(), []
while True:
    z = time.time()
    x = Client(C).synchro(d) if pages == 0 else c.synchro(d)
    durees.append(time.time() - z)
    pages += 1
    for y in x['cartes']:
        recu[y['id']] = recu.get(y['id'], 0) + 1
    d = x['rev']
    if not x['suite']:
        break
r.check('un nouvel appareil recoit tout, chaque carte une seule fois', len(recu) == 10000 and
        set(recu.values()) == {1} and d == rev, '%d pages, %.1f s, %.2f s au pire' % (pages, time.time() - t0, max(durees)))
r.check('les pages restent petites', 6 <= pages <= 20, pages)
# reglages et jours de serie changes avant ou apres les cartes : le numero avance
# de page en page, ils ne doivent pas etre sautes
D = base.compte('denis')
d1 = Client(D)
rev = d1.synchro(0, opts=o(7, T), jours=['2027-01-04'])['rev']
for i in range(0, 1500, 500):
    rev = d1.synchro(rev, cartes=[carte(j) for j in range(i, i + 500)])['rev']


def depuis_zero():
    d, vu = 0, {}
    while True:
        x = Client(D).synchro(d)
        vu.update({cle: x[cle] for cle in ('opts', 'jours') if cle in x})
        d = x['rev']
        if not x['suite']:
            return vu


x = depuis_zero()
r.check('compte recu en plusieurs pages : reglages et jours de serie arrivent aussi', x == {
    'opts': o(7, T), 'jours': ['2027-01-04']}, x)
d1.synchro(rev, jours=['2027-01-05'])
x = depuis_zero()
r.check('... meme changes apres toutes les cartes', x.get('jours') == ['2027-01-04', '2027-01-05'], x)
# pendant qu'il recoit, ce qu'il envoie attend
x = c.synchro(0, cartes=[carte(20000)])
r.check('tant qu\'il reste a recevoir, rien n\'est pris', x['suite'] is True and ligne('c_carte20000', C) is None)
# les pages avancent meme si un autre appareil change des cartes entre deux
d, vues, tour = 0, {}, 0
while True:
    x = c.synchro(d)
    for y in x['cartes']:
        vues[y['id']] = y['q']
    d = x['rev']
    if not x['suite']:
        break
    tour += 1
    if tour in (2, 4):
        Client(C).synchro(numero(C), cartes=[
            carte(j, T + 10 ** 6 + tour, q='change%d' % tour) for j in range(tour, tour + 3)])
r.check('... meme si l\'autre appareil change des cartes entre deux pages', len(vues) == 10000 and
        [vues['c_carte%05d' % j] for j in range(2, 7)] == ['change2', 'change2', 'change4', 'change4', 'change4'],
        [vues['c_carte%05d' % j] for j in range(2, 7)])

print('[Limites]')
o0 = int(adm.un('select octets from public.fc_comptes where user_id=%s' % lit(C)))
rev = numero(C)
gros = lambda i, k=200: [carte(30000 + i + j, a='x' * 9000) for j in range(k)]
i = 0
while True:
    e = refus(lambda: c.synchro(rev, cartes=gros(i)))
    if e != 'accepte':
        break
    i += 200
    rev += 1
o1 = int(adm.un('select octets from public.fc_comptes where user_id=%s' % lit(C)))
r.check('10 Mo par compte, pas plus', e == 'plein' and 8_150_000 < o1 <= 10_000_000, (e, o0, o1))
r.check('... l\'envoi de trop est annule en entier', ligne('c_carte%05d' % (30000 + i), C) is None and
        numero(C) == rev)
r.check('... on peut toujours raccourcir ou supprimer', refus(lambda: c.synchro(rev, cartes=[
    carte(30000, T + 9, a='court', **{'del': T})])) == 'accepte')
r.check('... les autres comptes ne sont pas genes', refus(lambda: b.synchro(numero(B), cartes=[
    carte(77)])) == 'accepte')
# la limite pour tous les comptes ensemble, essayee avec une valeur plus petite
sql = open(os.path.join(ROOT, 'supabase', 'cartes.sql'), encoding='utf-8').read()
petit = sql.replace('limite_tous constant bigint := 300000000;', 'limite_tous constant bigint := 1000000;')
assert petit != sql
adm.q(petit)
x = [refus(lambda: b.synchro(numero(B), cartes=[k])) for k in (
    carte(78), carte(77, T + 1, a='R'), carte(77, T + 2, a='R', **{'del': T}))]
r.check('place de tous les comptes ensemble depassee : plus d\'ajout, on peut encore reduire et supprimer',
        x == ['plein', 'accepte', 'accepte'], x)
adm.q(sql)
r.check('... puis tout remarche', refus(lambda: b.synchro(numero(B), cartes=[carte(78)])) == 'accepte')
D = base.compte('diane')
d = Client(D)
r.check('2 000 paquets au plus', refus(lambda: d.synchro(0, paquets=[paquet(j) for j in range(2000)])) == 'accepte'
        and refus(lambda: d.synchro(1, paquets=[paquet(2000)])) == 'plein')

# ==========================================================================
print('[Deux appareils en meme temps]')
E = base.compte('eva')
Client(E).synchro(0, paquets=[paquet(1)], cartes=[carte(1)])
pb = []


def bombarde(k):
    try:
        c, d = Client(E), 0
        for i in range(25):
            x = c.synchro(d, cartes=[
                carte(1000 * k + i), carte(1, T + 10 * i + k, q='%d-%d' % (k, i), tm=T + 10 * i + k, st=2, s=k + 1,
                                           d=5, due=T, last=T, reps=1, h={'t%d%d' % (k, i): '3 1 1 0 0'})])
            d = x['rev']
    except Exception as e:
        pb.append(repr(e))


L = [threading.Thread(target=bombarde, args=(k,)) for k in range(1, 5)]
[t.start() for t in L]
[t.join() for t in L]
l = ligne('c_carte00001', E)
n = int(adm.un('select count(*) from public.fc_cartes where user_id=%s' % lit(E)))
r.check('4 appareils, 100 envois croises : aucune carte ni reponse perdue', not pb and n == 101 and
        len(l['h']) == 100, (pb, n, len(l['h'])))
r.check('... et la version la plus recente a gagne', l['q'] == '4-24' and l['ts'] == T + 244 and l['s'] == 5, l['q'])
revs = [int(y['rev']) for y in adm.q('select distinct rev from public.fc_cartes where user_id=%s order by 1' % lit(E))]
r.check('... chaque envoi a son numero', numero(E) == 101, len(revs))

print('[Compte supprime]')
vieux = Client(B)
r.check('avant : Bob a des cartes', ligne('c_carte00001', B) is not None)
adm.q('delete from auth.users where id=%s' % lit(B))
r.check('tout part avec lui', all(adm.un('select count(*) from public.%s where user_id=%s' % (t, lit(B))) == '0'
                                  for t in ('fc_comptes', 'fc_paquets', 'fc_cartes')))
r.check('un appareil encore connecte ne recree rien', refus(lambda: vieux.synchro(0, cartes=[carte(1)])) == '23503' and
        ligne('c_carte00001', B) is None)
r.check('les autres comptes sont intacts', ligne('c_carte00003') is not None)

print('[Relancer le script]')
e1 = etat(A)
base.fichier(os.path.join(ROOT, 'supabase', 'cartes.sql'))
r.check('aucune donnee touchee', etat(A) == e1 and Client(A).synchro(e1[2]['rev'])['rev'] == e1[2]['rev'])
base.close()
raise SystemExit(r.end(r))
