# @postgres @parties-2
# Synchro des cartes au hasard. Deux ou trois appareils du meme compte (parfois
# deux onglets, parfois un vieux navigateur) creent, corrigent, suppriment,
# revisent, annulent, restaurent une sauvegarde. Leurs
# horloges different, le reseau coupe, l'app se ferme en plein echange. A la
# fin, ils doivent tous avoir la meme chose que le serveur, et ce que le juge
# attend : il note chaque action, et n'utilise rien du code du site. Rien de
# perdu, rien en double, rien d'invente.
# Partie 1 : comme en vrai. Partie 2 : echanges en tout petits morceaux.
# JUSTDO_HASARD : nombre de parties jouees, JUSTDO_GRAINE : la premiere.
import os
import random
import sys
import time
from collections import Counter, defaultdict
from cdp import Report
from outils import J, partie
from outils_synchro import Appareil, Navigateur, Pont

N = int(os.environ.get('JUSTDO_HASARD', 40))
G = int(os.environ.get('JUSTDO_GRAINE', 1))
T0 = 1799071200000                          # lundi 4 janvier 2027, 15:00
TEXTE, MEMOIRE = ('del', 'k', 'n', 'q', 'a'), ('st', 'step', 's', 'd', 'due', 'last', 'reps', 'laps')
PAQUET = ('del', 'name', 'subj', 'chap')
LOG = ('c', 'k', 't', 'r', 'ms', 'j', 'wt', 'f')

# Une action au hasard (graine g), comme les ecrans la feraient : avec ce que
# l'ecran a lu, parfois depasse (E). Renvoie les lignes telles qu'enregistrees.
ACTIONS = """
(function () {
  if (!window.D) return;
  const ID = (a, b) => (a.id < b.id ? -1 : 1);
  let E = null, faites = [];
  const tirage = (a) => () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  window.fais = async (k, g) => {
    const h = tirage(g), un = (L) => L[Math.floor(h() * L.length)];
    const mot = () => un(['é', '日本', '😀', 'x²', 'mot', "l'eau", '<b>']) + Math.floor(h() * 1e6);
    if (!E || h() < 0.6) E = await D.lire();
    const e = E, t = Date.now(), P = [...e.decks.values()].sort(ID), C = [...e.cards.values()].sort(ID);
    const vif = (x) => !x.del, p = un(P.filter(vif));
    const c = un(C.filter((x) => !x.del && e.decks.get(x.k) && !e.decks.get(x.k).del));
    const R = { decks: [], cards: [], logs: [], opts: null, err: '' };
    try {
      if (k === 'paquet') {
        R.decks.push(await D.paquet(e, { name: mot(), subj: un(['', 'Maths', 'SVT']), ex: un(['', '', 'ex_a', 'ex_b']) }));
      } else if (k === 'renomme' && p) {
        R.decks.push(await D.paquet(e, { id: p.id, name: mot(), chap: mot() }));
      } else if (k === 'relie' && p) {
        R.decks.push(...await D.relier(e, un(['ex_a', 'ex_b']), P.filter(() => h() < 0.4).map((x) => x.id)));
      } else if (k === 'cartes' && p) {
        const maj = C.filter((x) => x.k === p.id && !x.del && h() < 0.2).map((x) => ({ id: x.id, a: mot() }));
        R.cards.push(...await D.ajouter(e, p.id, Array.from({ length: 1 + Math.floor(h() * 4) },
          () => ({ q: mot(), a: mot() })), maj));
      } else if (k === 'corrige' && c) {
        R.cards.push(await D.corriger(e, c.id, mot(), mot()));
      } else if (k === 'supprime' && c) {
        R.cards.push(await D.supprimer(e, 'cards', c.id, true));
      } else if (k === 'remet' && C.some((x) => x.del)) {
        R.cards.push(await D.supprimer(e, 'cards', un(C.filter((x) => x.del)).id, false));
      } else if (k === 'supprimeP' && p) {
        R.decks.push(await D.supprimer(e, 'decks', p.id, true));
      } else if (k === 'remetP' && P.some((x) => x.del)) {
        R.decks.push(await D.supprimer(e, 'decks', un(P.filter((x) => x.del)).id, false));
      } else if (k === 'revise') {
        const x = h() < 0.4 ? c : D.suivante(e, null, t);
        if (x) {
          const l = await D.repondre(e, x.id, 1 + Math.floor(h() * 4), t, Math.floor(h() * 90000), h() < 0.15);
          faites.push(l);
          R.logs.push(l);
          R.cards.push(e.cards.get(x.id));
        } else R.err = 'rien';
      } else if (k === 'annule' && faites.length) {
        const l = faites.pop();
        R.cards.push(await D.annuler(e, l));
        R.logs.push(Object.assign({}, l, { x: 1 }));
      } else if (k === 'options') {
        await D.options(e, { neuves: Math.floor(h() * 30), ret: un([0.8, 0.85, 0.9, 0.95]) });
        R.opts = e.opts;
      } else if (k === 'encore') {
        await D.encore(e, 10, t);
        R.opts = e.opts;
      } else if (k === 'sauve') {
        sessionStorage.setItem('__sauve', JSON.stringify(await D.exporter()));
      } else if (k === 'restaure' && JSON.parse(sessionStorage.getItem('__sauve') || 'null')) {
        await D.restaurer(D.verifier(JSON.parse(sessionStorage.getItem('__sauve'))), D.espace());
        E = null;
        R.tout = await etatBase();
      } else R.err = 'rien';
    } catch (x) {
      R.err = x.code || String(x);
      E = null;
    }
    return R;
  };
})();
"""
POIDS = {'revise': 10, 'synchro': 9, 'corrige': 4, 'cartes': 3, 'renomme': 2, 'supprime': 2, 'annule': 2,
         'paquet': 1, 'relie': 1, 'remet': 1, 'supprimeP': 1, 'remetP': 1, 'options': 1, 'relance': 1,
         'encore': 0.4, 'sauve': 1, 'restaure': 1.5, 'horloge': 0.6}


def jour(t):
    return time.strftime('%Y-%m-%d', time.localtime(t / 1000))


class Juge:
    """Ce qui a ete fait, version par version. La plus recente doit gagner ;
    deux versions de la meme milliseconde se valent (n'importe laquelle, mais
    la meme partout)."""

    def __init__(self):
        self.v = defaultdict(lambda: defaultdict(list))     # (sorte, id, partie) -> date -> valeurs
        self.logs = {}
        self.annules = set()
        self.reprise = False
        self.pb = []

    def note(self, sorte, x, date, champs):
        self.v[sorte, x['id'], date][x[date]].append({c: x[c] for c in champs})

    def action(self, k, r):
        if r['err'] not in ('', 'rien', 'conflit'):
            self.pb.append('%s : erreur %s' % (k, r['err']))
        for x in r['decks']:
            if k != 'relie':
                self.note('p', x, 'ts', PAQUET)
            if k in ('relie', 'paquet'):
                self.note('p', x, 'tx', ('ex',))
        for x in r['cards']:
            neuve = ('c', x['id'], 'ts') not in self.v
            if k not in ('revise', 'annule'):
                self.note('c', x, 'ts', TEXTE)
            if neuve or k in ('revise', 'annule'):
                self.note('c', x, 'tm', MEMOIRE)
        for x in r['logs']:
            if x['x']:
                self.annules.add(x['id'])
            elif x['id'] in self.logs:
                self.pb.append('deux reponses de meme nom')
            else:
                self.logs[x['id']] = {c: x[c] for c in LOG}
        if r['opts']:
            self.v['o', '', 'ts'][r['opts']['ts']].append({c: r['opts'][c] for c in ('neuves', 'ret', 'plus')})
        if 'tout' in r:
            self.restauree(r['tout'])

    def restauree(self, b):
        """Une sauvegarde peut seulement faire revenir une ligne supprimee."""
        self.reprise = True
        for sorte, L, champs in (('p', b['decks'], PAQUET), ('c', b['cards'], TEXTE)):
            for x in L:
                V = self.v[sorte, x['id'], 'ts']
                if x['ts'] in V or (sorte == 'p' and self.revenu(x)):
                    continue
                ici = {c: x[c] for c in champs}
                if x['del'] or not any(dict(w, **{'del': 0}) == ici for L2 in V.values() for w in L2):
                    self.pb.append('inventee par la sauvegarde : %r' % x)
                V[x['ts']].append(ici)

    def revenu(self, p):
        """Paquet supprime, revenu parce qu'une carte y a ete touchee apres."""
        V = self.v['p', p['id'], 'ts']
        return (not p['del'] and any(dict(w, **{'del': 0}) == {c: p[c] for c in PAQUET}
                                     for d, L in V.items() if d < p['ts'] for w in L if w['del'])
                and any(w['k'] == p['id'] and not w['del'] for (s, _, d), V2 in self.v.items()
                        if s == 'c' and d == 'ts' for w in V2.get(p['ts'], [])))

    def partie(self, nom, sorte, x, date, champs):
        V = self.v[sorte, x['id'], date]
        ici = {c: x[c] for c in champs}
        fin = max(V)
        if x[date] == fin and ici in V[fin]:
            return
        if sorte == 'p' and date == 'ts' and x[date] > fin and self.revenu(x):
            return
        self.pb.append('%s %s : %r (%d), attendu %r (%d)' % (nom, date, ici, x[date], V[fin], fin))

    def verdict(self, b, jours):
        """b : ce que contient un appareil a la fin (tous ont la meme chose)."""
        for sorte, nom, L in (('p', 'paquet', b['decks']), ('c', 'carte', b['cards'])):
            ids = [x['id'] for x in L]
            tous = {i for s, i, _ in self.v if s == sorte}
            if len(ids) != len(set(ids)) or set(ids) != tous:
                self.pb.append('%d %ss au lieu de %d' % (len(ids), nom, len(tous)))
                return
            for x in L:
                self.partie(nom, sorte, x, 'ts', PAQUET if sorte == 'p' else TEXTE)
                self.partie(nom, sorte, x, *(('tx', ('ex',)) if sorte == 'p' else ('tm', MEMOIRE)))
        morts = {p['id']: p['ts'] for p in b['decks'] if p['del']}
        for c in b['cards']:
            if not c['del'] and c['ts'] > morts.get(c['k'], 9e15):
                self.pb.append('carte perdue dans un paquet supprime avant elle')
        ici = {x['id']: {c: x[c] for c in LOG} for x in b['logs']}
        if ici != self.logs or len(ici) != len(b['logs']):
            self.pb.append('historique : %d reponses au lieu de %d' % (len(b['logs']), len(self.logs)))
        if {x['id'] for x in b['logs'] if x['x']} != self.annules:
            self.pb.append('reponses annulees differentes')
        if ('o', '', 'ts') in self.v:
            V = self.v['o', '', 'ts']
            o = [m for m in b['meta'] if m['k'] == 'opts']
            if not o or {c: o[0][c] for c in ('neuves', 'ret', 'plus')} not in V[max(V)]:
                self.pb.append('reglages : %r, attendu %r' % (o, V[max(V)]))
        # serie : 60 s au plus par carte, rien pendant un Pomodoro
        temps, large = defaultdict(Counter), defaultdict(Counter)
        for i, l in self.logs.items():
            if not l['f'] & 4:
                large[jour(l['t'])][l['c']] += l['ms']
                if i not in self.annules:
                    temps[jour(l['t'])][l['c']] += l['ms']
        somme = {d: sum(min(60000, x) for x in m.values()) for d, m in temps.items()}
        max_ = {d: sum(min(60000, x) for x in m.values()) for d, m in large.items()}
        manque = [d for d, s in somme.items() if s >= 300000 and d not in jours]
        if manque and not self.reprise:
            self.pb.append('jours de serie oublies : %r' % manque)
        trop = [d for d in jours if max_.get(d, 0) < 120000]
        if trop:
            self.pb.append('jours de serie inventes : %r' % trop)


def sans(b):
    """Ce qui doit etre pareil partout : pas ce qui reste sur l'appareil."""
    r = {k: {x['id']: x for x in b[k]} for k in ('decks', 'cards')}
    r['logs'] = {x['id']: {c: x[c] for c in LOG + ('x',)} for x in b['logs']}
    o = [m for m in b['meta'] if m['k'] == 'opts']
    r['opts'] = o[0] if o and o[0]['ts'] else {}
    return r


def b36(n):
    s = ''
    while n:
        n, x = divmod(n, 36)
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[x] + s
    return s


def joue(graine, pont, A, stats):
    h = random.Random(graine)
    uid = pont.compte('h%d' % graine)
    A = [A['abcA'.index(x)] for x in h.choice(['ab', 'ab', 'abc', 'aAb'])]
    # studieux : de vraies seances, des jours valides pour la serie
    pas = h.choice([(10, 5000, 20000, 60000), (10, 500, 5000, 60000, 60000, 600000, 7200000, 30000, 90000000)])
    juge = Juge()
    T = T0 + h.randrange(86400000)
    ecart = [h.choice([0, h.randint(-500, 500) * 1000]) for _ in A]
    coupures = h.choice([0, 0.1, 0.3, 0.5])
    pont.appels = []

    def panne(n, corps):
        x = h.random()
        if x > coupures:
            return ('lent', h.random() * 0.03) if h.random() < 0.3 else None
        stats['coupures'] += 1
        x = h.choice(['avant', 'apres', 'apres', 500, 503])
        return ('lent', h.random() * 0.03, x) if h.random() < 0.5 else x
    pont.panne = panne

    def heure(i):
        A[i].heure((T + ecart[i]) // 10 * 10 + i)

    def action(i, k):
        nonlocal T
        T += h.choice(pas)
        heure(i)
        r = A[i].b.ev('fais(%s,%d)' % (J(k), h.randrange(1 << 30)))
        juge.action(k, r)
        stats[r['err'] or k] += 1

    for i, a in enumerate(A):
        a.compte(uid)
        a.b.ev("sessionStorage.removeItem('__sauve');sessionStorage.setItem('__vieux',%s);true" % J(
            h.choice(['', '', '1'])))
        a.relance()
        heure(i)
    noms, poids = list(POIDS), list(POIDS.values())
    if len(pas) == 4:
        poids[0] = 30
    for i in range(len(A)):
        if h.random() < 0.7:
            action(i, 'paquet')
            action(i, 'cartes')
    for _ in range(h.randint(15, 45)):
        i = h.randrange(len(A))
        k = h.choices(noms, poids)[0]
        if k == 'relance':
            A[i].relance()
        elif k == 'horloge':
            ecart[i] = h.randint(-500, 500) * 1000
        elif k == 'sauve' and h.random() < 0.4:
            # la sauvegarde d'un appareil, restauree sur un autre
            action(i, k)
            A[(i + 1) % len(A)].b.ev("sessionStorage.setItem('__sauve',%s);true" % J(
                A[i].b.ev("sessionStorage.getItem('__sauve')") or 'null'))
        elif k == 'synchro':
            tous = range(len(A)) if h.random() < 0.3 else [i]
            for x in tous:
                A[x].b.ev('window.__s=synchro();true')
            # pendant l'echange : d'autres actions, ou l'app est fermee
            while h.random() < 0.35:
                action(h.choice(tous), h.choice(['revise', 'corrige', 'supprime', 'cartes', 'renomme', 'annule',
                                                 'supprimeP', 'options', 'relie']))
                stats['pendant'] += 1
            for x in tous:
                if h.random() < 0.15:
                    time.sleep(h.random() * 0.04)
                    A[x].relance()
                    stats['fermee'] += 1
                else:
                    stats['etat ' + A[x].b.ev('window.__s')['s']] += 1
        else:
            action(i, k)

    # fini : plus de coupure, chacun se synchronise jusqu'a ce que rien ne bouge
    pont.panne = None
    tours, rev = 0, -1
    while tours < 8:
        tours += 1
        for a in A:
            e = a.synchro()
            if e['s'] != 'ok' or e['n'] or e['refus']:
                juge.pb.append('synchro finale : %r' % e)
        r = (pont.moi(uid) or {'rev': 0})['rev']
        if r == rev:
            break
        rev = r
    stats['tours %d' % tours] += 1
    if tours > 5:
        juge.pb.append('%d tours avant le calme' % tours)
    B = [a.base(True) for a in A]
    for b in B:
        if any('env' in x or 'finir' in x for L in b.values() for x in L):
            juge.pb.append('il reste une marque a envoyer')
        if any(m['rev'] != rev for m in b['meta'] if m['k'] == 'synchro'):
            juge.pb.append('pas au meme numero que le serveur')
    if any(sans(b) != sans(B[0]) for b in B[1:]):
        juge.pb.append('les appareils ne sont pas d\'accord')
    jours = [a.b.ev('D.jours()') for a in A]
    if any(j != jours[0] for j in jours):
        juge.pb.append('series differentes : %r' % jours)
    # le serveur a exactement la meme chose
    b, cartes = sans(B[0]), pont.lignes(uid, 'fc_cartes')
    H = defaultdict(dict)
    for l in b['logs'].values():
        H[l['c']][b36(l['t'])] = ' '.join(str(l[c]) for c in ('r', 'ms', 'j', 'wt', 'f'))
        if l['x']:
            H[l['c']]['-' + b36(l['t'])] = 1
    if pont.lignes(uid, 'fc_paquets') != b['decks'] or {i: {k: v for k, v in x.items() if k != 'h'} for i, x in
                                                        cartes.items()} != b['cards'] or \
            any(x['h'] != H.get(i, {}) for i, x in cartes.items()):
        juge.pb.append('le serveur n\'a pas la meme chose')
    moi = pont.moi(uid) or {'jours': []}
    if moi['jours'] != jours[0]:
        juge.pb.append('serie du serveur differente')
    juge.verdict(B[0], jours[0])
    stats['cartes'] += len(B[0]['cards'])
    stats['reponses'] += len(B[0]['logs'])
    stats['jours'] += len(jours[0])
    stats['revenus'] += sum(1 for p in B[0]['decks'] if p['ts'] not in juge.v['p', p['id'], 'ts'])
    return juge.pb


r = Report()
nav = Navigateur()
for n, titre in ((1, 'echanges normaux'), (2, 'echanges en petits morceaux')):
    if not partie(n):
        continue
    print('[Au hasard : %s]' % titre)
    pont = Pont(petit=n == 2)
    A = [Appareil(nav, pont, x + str(n), petit=n == 2, plus=ACTIONS) for x in 'abca']
    stats, rates, t = Counter(), [], time.time()
    for g in range(G, G + N):
        pb = joue(g * 10 + n, pont, A, stats)
        if pb:
            rates.append((g, pb))
            print('  partie %d : %s' % (g, ' | '.join(pb)[:1500]))
    r.check('%d parties : tout le monde a la meme chose, rien de perdu ni d\'invente' % N, not rates,
            'ratees : %s' % [g for g, _ in rates] if rates else '%.0f s' % (time.time() - t))
    r.check('... et il s\'est passe assez de choses', all(stats[k] for k in (
        'coupures', 'fermee', 'pendant', 'revise', 'annule', 'restaure', 'conflit')), dict(stats))
    pont.close()
nav.close()
sys.exit(1 if r.end(nav) else 0)
