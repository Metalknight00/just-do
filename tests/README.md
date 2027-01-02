# Tests de Just do

Ces tests ouvrent le site dans un Chrome sans fenêtre et vérifient qu'il
marche comme prévu, sur ordinateur et sur téléphone. Ils n'utilisent que
Python : rien à installer en plus.

À lancer **avant chaque publication** sur GitHub.

## Ce qu'il faut

- Python 3.8 ou plus récent.
- Google Chrome ou Microsoft Edge. Le chemin est trouvé tout seul ; sinon,
  indique-le dans la variable `CHROME`.
- Git, pour les tests qui partent d'une ancienne version (ils récupèrent les
  versions 1.3.0, 1.7.0, 1.9.0 à 1.13.0 et 1.15.0 dans l'historique du projet).
- Pour la synchro des cartes et la semaine entre amis : un PostgreSQL 17
  portable (voir plus bas). Sans lui, ces tests sont sautés et le lanceur le dit.

## Lancer les tests

Depuis le dossier du projet :

```
python tests/run.py
```

Le lanceur sert le site lui-même sur un port libre et lance les tests locaux
plusieurs à la fois (6 au plus, selon l'ordinateur) : environ dix minutes
en tout. Il affiche `OK` ou `ECHEC` pour chacun, puis `Tout est bon.` quand
tout passe.

D'autres façons de le lancer :

| Commande | Effet |
| --- | --- |
| `python tests/run.py compte rappels` | seulement ces tests |
| `python tests/run.py --reseau` | ajoute la lecture d'une photo et d'un PDF (télécharge les lecteurs depuis jsDelivr) |
| `python tests/run.py --en-ligne` | vérifie le site publié, **après** un push (compte environ une minute de mise en ligne) |
| `python tests/run.py -v` | affiche le détail de chaque vérification |
| `python tests/run.py -j 1` | un test à la fois (ordinateur lent) |

Les captures d'écran sont enregistrées dans `tests/captures/` (dossier
ignoré par git) : un bon moyen de voir le résultat sans ouvrir le site.

## Les tests

| Fichier | Ce qu'il vérifie |
| --- | --- |
| `t_ordinateur.py` | parcours complet sur ordinateur : pop-up des nouveautés, accueil, paramètres, planning depuis un fichier `.ics`, vues, tâches, Pomodoro, rangs, méthodes, Mode Performance, anglais, tuto, confidentialité |
| `t_telephone.py` | téléphone : barre du haut sur une ligne, glisser entre les 4 onglets, retour Android, planning, fenêtres en feuille du bas, petit écran |
| `t_barre_haut.py` | la barre du haut touche les bords de l'écran à toutes les largeurs |
| `t_nouveau.py` | nouvel utilisateur (choix de la langue), pop-up des nouveautés en français et en anglais |
| `t_ancien_planning.py` | un planning fait avec la 1.3.0 est repris sans rien perdre |
| `t_reprise_170.py` | un planning fait avec la 1.7.0 s'ouvre à l'identique ; rien de ce qui a été retiré ne revient quand la journée type change |
| `t_reprise_190.py` | un tableau perso fait avec la 1.9.0 est repris sans rien perdre et devient un score ; un appareil encore en 1.9.0 lit les nouvelles données et ses changements reviennent sans rien abîmer |
| `t_reprise_1100.py` | des semaines d'usage avec la 1.10.0 (notes, scores, planning, contrôle, vœu, Pomodoro) sont reprises sans rien perdre ; un appareil encore en 1.10.0 lit les nouvelles données et ses changements reviennent sans effacer les chapitres, l'oral, les comptes à rebours ni les succès |
| `t_reprise_1150.py` | la vraie mise à jour depuis la 1.15.0 : tâches (faite, barrée, étoilée), contrôle, cartes et Pomodoro intacts à la lettre près ; le lendemain, l'app propose ce qui n'a pas été fait ; un onglet resté en 1.15.0 marche encore, l'app s'ouvre sans réseau, retour à la 1.15.0 sans perte ; la même chose au téléphone, en mode Liste |
| `t_reprise_1130.py` | la vraie mise à jour depuis la 1.13.0 : une journée entière faite avec elle (emploi du temps importé, semaine créée, tâche, contrôle, cartes, 3 pomodoros), puis la nouvelle version le lendemain. Tout est intact à la lettre près, la pause longue n'arrive plus trop tôt, un onglet resté en 1.13.0 marche encore, l'app s'ouvre sans réseau, retour à la 1.13.0 sans perte ; un focus en cours pendant la mise à jour continue et compte une seule fois |
| `t_reprise_1120.py` | la vraie mise à jour depuis la 1.12.0 : notes et cartes intactes à la lettre près, un onglet resté en 1.12.0 importe encore un `.ics`, le nouvel import remplace l'emploi du temps sans toucher au reste, l'app s'ouvre sans réseau ; retour à la 1.12.0 sans perte |
| `t_reprise_1110.py` | la vraie mise à jour depuis la 1.11.0 : une seule adresse, le même navigateur, son mode hors connexion et les consignes de cache de GitHub. Ce qui était noté est intact à la lettre près, les cartes arrivent et se relient à un contrôle déjà noté, un onglet resté en 1.11.0 marche encore, l'app s'ouvre sans réseau ; et si la 1.11.0 devait revenir en ligne, rien ne serait perdu |
| `t_synchro.py` | fusion des copies entre deux appareils : planning, contrôles, tableaux perso, activités de sport, tâches du Pomodoro |
| `t_deux_appareils.py` | deux appareils ouverts en même temps : les changements arrivent sans recharger la page, rien n'est touché pendant une saisie, avec un faux serveur |
| `t_compte.py` | « Mot de passe oublié ? », lien reçu par e-mail, lien expiré, suppression du compte |
| `t_rappels.py` | rappels au début des créneaux, notifications, bouton « Lancer un Pomodoro » |
| `t_rappels_push.py` | rappels du planning quand l'appli est fermée : activation, liste envoyée au serveur (avec et sans compte), réglages, refus, Opera, notification reçue par le service worker et clics |
| `t_liste.py` | mode Liste : ajout rapide, les 3 importantes, plus tard, report au lendemain, lien avec le Pomodoro, retour au planning, téléphone, anglais |
| `t_pomodoro.py` | Pomodoro : la pause longue tous les 4 (ou le nombre choisi), le compteur qui repart chaque jour, la croix rouge qui met en pause sur ordinateur (pas sur téléphone), page rechargée, PC éteint, deux fenêtres (un seul minuteur, une seule liste de tâches), temps de pause compté à part sans points, survol de Progrès |
| `t_planning_utile.py` | planning : une plage vide propose quoi faire (tâche, contrôle, matière du prochain cours, cartes) sans rien enregistrer, Pomodoro lancé depuis une plage et plage cochée toute seule, « Y faire autre chose », la semaine en grille, « Alléger ma semaine », téléphone, anglais |
| `t_journee.py` | journée réussie : les 1 à 3 importantes proposées par l'app, « Ça me va », « Changer », cocher ou lancer un Focus vaut un oui, la fête annoncée une seule fois, jours passés, vue Liste, accueil, bouton « Plus », un Focus sur chaque tâche pas faite, deux appareils, deux fenêtres, téléphone, petit écran de PC, anglais, Mode Performance |
| `t_recompenses.py` | récompenses : la fête de la journée réussie (une fois par jour, trois secondes, un toucher ou une touche la ferme, un seul écran quand la série est sécurisée par le même geste), le calendrier de Progrès et les étoiles du mois, « On repart doucement » après un jour sans rien (dix minutes suffisent, le plan normal à un toucher, rien n'est déplacé ni effacé), vue Liste, téléphone, petit écran de PC, anglais, Mode Performance |
| `t_minimal.py` | mode minimal : « Simple » ou « Complet » au premier lancement, une tâche, cinq minutes, c'est fait ; rien de noté et cinq minutes suffisent ; un planning déjà rempli que rien ne change, « Changer », retour dans tout Just do ; rien qui s'ouvre tout seul, glisser et clavier, « Retour », minuit, deux fenêtres, les amis, téléphone, petits écrans de PC, anglais, Mode Performance |
| `t_survols.py` | chaque bouton réagit au passage de la souris, sur toutes les pages, sans rien déplacer, et rien ne change au doigt |
| `t_reglages.py` | régler sa semaine : une question par écran la première fois avec l'aperçu, puis une ligne par réglage, annuler, plages retirées qui ne reviennent pas seules, semaines A et B, vacances, clavier, petits écrans, anglais |
| `t_vacances.py` | vacances scolaires : zones, calendrier intégré et officiel, période ajoutée à la main, pas de rappel de cours ces jours-là |
| `t_controles.py` | contrôles, partiels, oraux et examens : ajout en deux étapes, réglages repliés, contrôle sans séance, chapitres, séances placées dans les moments libres et quoi faire à chacune, séance manquée replacée toute seule, fiche « où j'en suis », accueil, semaine, mois, rappels, agenda, image, mode Liste, téléphone, anglais |
| `t_tableaux.py` | tableaux perso : jusqu'à 5, idées toutes prêtes, en heures, oui / non ou en nombre, plusieurs scores par jour, courbe, anciennes notes gardées quand le type change, limites, suppression, menu, accueil, bilan, téléphone, anglais |
| `t_nouveautes_1110.py` | nouveautés de la 1.11.0 : comptes à rebours, succès, « juste 5 minutes », focus passé, repris ou oublié en pause, ambiances sonores, mode moine, raccourcis (icône, clavier, pastille), « maths demain 17h », emploi du temps au doigt, « Te revoilà », saisie plus rapide, vœu « Plus tard », premier lancement ; aucun lien ni fichier vers un autre site ; fichiers et sons gardés hors ligne |
| `t_cartes.py` | cartes de révision (Focus > Cartes) : calcul FSRS-6 comparé à 1 680 réponses de l'implémentation de référence (`fsrs_reference.py`), paquets, quatre notes, annuler, historique, réglages, import (20 000 lignes, doublons, lignes et fichiers abîmés), sauvegarde et restauration après effacement, plusieurs comptes sur le même appareil, deux fenêtres, champ de recherche, 2 000 cartes, hors connexion, téléphone, anglais ; fichier d'un autre compte, cartes restées ailleurs, export et import de la fenêtre Compte, compte supprimé ; aucune carte dans les données habituelles du compte |
| `t_cartes_etudes.py` | cartes de révision et tes études : règle de la série (5 minutes, ou tout ce qui était prévu en 2 minutes au moins ; 60 secondes au plus par carte ; rien pendant un Pomodoro ; aucun point ; une fois par jour), paquets reliés à un contrôle (des semaines de révision simulées : chaque carte vue dans les 3 derniers jours, nombre annoncé = nombre montré), fiche du contrôle, accueil, fête de la série, contrôle passé, supprimé ou déplacé, planning et points inchangés, plusieurs comptes, sauvegarde, données de la phase 1, deux fenêtres, 20 000 cartes, téléphone, anglais |
| `t_motiver_sql.py` | `supabase/motiver.sql` : une notification par jour et par ami, jamais la nuit, seulement entre amis, refus, droits, et les autres rappels qui ne changent pas |
| `t_motiver.py` | motiver ou féliciter ses amis : la liste, un seul ou tous, les réponses du serveur, pannes, serveur pas encore à jour, réglage, le texte de la notification, téléphone et anglais |
| `t_cartes_themes.py` | cartes de révision rangées par thème : sans thème, la liste ne change pas ; regrouper, replier (par compte), réviser un seul thème, ranger plusieurs paquets et annuler, créer et importer au bon endroit, noms bizarres, téléphone et anglais, et un autre appareil |
| `t_cartes_synchro.py` | cartes de révision sur plusieurs appareils, avec un vrai PostgreSQL : l'app complète sur un PC et un téléphone du même compte (créer, corriger, supprimer, réviser, écrans ouverts, retour trop rapide ou après une longue veille), hors ligne, réponse perdue, app fermée pendant l'envoi, serveur en panne, horloge fausse, compte plein, plusieurs comptes et onglets, compte supprimé, vraie base d'avant la synchro (`cartes_v1.json`), série à deux appareils, chaque désaccord prévu dans les deux ordres, 10 000 cartes, rien d'autre ne bouge dans l'app |
| `t_cartes_hasard.py` | des parties au hasard : deux ou trois appareils (et deux onglets) modifient les mêmes cartes, avec coupures, app fermée au pire moment, sauvegardes déplacées, vieux navigateurs et horloges décalées. Un arbitre écrit à part, en Python, calcule ce qu'on doit trouver à la fin. `JUSTDO_HASARD=500` en joue plus, `JUSTDO_GRAINE` rejoue une partie |
| `t_cartes_sql.py` | `supabase/cartes.sql` : droits (personne ne lit ni ne change les cartes d'un autre, aucune lecture directe), rejeu, tailles et limites, gros comptes, suppression du compte, relance du script |
| `t_nouveautes_180.py` | plusieurs sports le même jour, fête de la série, export en image, sonneries et musique de l'appareil |
| `t_methodes.py` | méthodes de révision et ressources de chaque matière |
| `t_nouveautes.py` | nouveautés de la 1.6.0 : premier lancement guidé (« Complet »), vœu (« Plus tard » retenu), 4 onglets, série unique et jokers, Progrès, bilan de la semaine, « Si… alors… », Focus, export vers l'agenda, page pub, confidentialité, aucune mesure d'audience |
| `t_lancement.py` | lancement avec un compte : un seul écran de chargement (le serpent), même quand la synchro recharge la page, Cloud lent, serveur injoignable, sans compte |
| `t_amis.py` | classement entre amis : code ami, lien d'invitation (même sans compte), ajouter / retirer un ami, changer de code, téléphone, anglais, avec un faux serveur |
| `t_amis_semaine.py` | la semaine entre amis : l'objectif commun en jours, plus petit la première semaine, ami absent, objectif atteint fêté une seule fois, « Motiver mes amis », quelqu'un de nouveau qui ouvre un lien d'invitation (carte d'accueil, compte, ami ajouté tout seul), les étoiles des journées réussies (envoyées, retirées, refusées), déconnexion, serveur lent, absent ou pas à jour, téléphone, anglais |
| `t_rappels_sql.py` | `supabase/rappels.sql` et `rappels-planning.sql` sur un vrai PostgreSQL : le serveur efface un appareil qui n'existe plus, et rien d'autre ; le planning du compte ne bouge pas |
| `t_amis_sql.py` | `supabase/amis-semaine.sql` sur un vrai PostgreSQL : seuls les amis voient les jours, jamais un jour futur, droits, amis retirés, compte supprimé, relance du script |
| `t_journees_amis_sql.py` | `supabase/journees-amis.sql`, ajouté à une base qui sert déjà : `fr_week` ne change pas, seuls les amis voient les étoiles, une étoile retirée, un appareil resté sur l'ancienne version, dire non (effacé aussitôt), droits, compte supprimé, relance du script |
| `t_classement_rappels.py` | classement (publier, badge Owner, retirer sa ligne, pseudo déjà pris) et rappels push (clé du serveur, abonnement, heure, désactivation), avec un faux serveur |
| `t_photo.py` | emploi du temps lu depuis une photo (Internet : `--reseau`) |
| `t_emploi_du_temps.py` | import de l'emploi du temps par n'importe quel bouton : PDF (dont plusieurs pages, protégé, abîmé), capture d'écran façon Pronote, `.ics` dans plusieurs encodages, messages clairs, retour sans perte, vacances ; tous les noms sont inventés (Internet : `--reseau`) |
| `t_en_ligne.py` | le site publié sur GitHub Pages (Internet : `--en-ligne`) |

## Données et comptes

Les tests ne touchent jamais au vrai Cloud : les appels à Supabase et au
calendrier des vacances sont bloqués. Les tests du compte, des rappels, du
classement, des amis, du lancement et des deux appareils les remplacent par
un faux serveur dans la page (`MOCK_JS` dans `outils.py`). Les tests qui ne
portent pas sur le premier lancement ni sur les fêtes (série, journée réussie)
les marquent comme déjà vus (`DEPART_FAIT` et `FETE_VUE`).
Ce blocage ne couvre que l'onglet principal : un test qui ouvre une autre
fenêtre coupe Internet dans tout le navigateur (`SANS_INTERNET` dans
`outils_cartes.py`).
Aucun vrai compte n'est créé et aucun e-mail n'est envoyé. Chaque test
utilise un profil Chrome neuf, supprimé à la fin.

## Synchro des cartes : un PostgreSQL sur ton PC

Les tests marqués `# @postgres` essaient `supabase/cartes.sql`, la synchro,
`supabase/amis-semaine.sql`, `supabase/journees-amis.sql` et les rappels sur un vrai PostgreSQL, lancé puis effacé par le test, sans jamais toucher à
la base en ligne. Il en faut un de la même version que Supabase (17), sans
installation : `embedded-postgres-binaries-windows-amd64` 17.12.0 du projet
Zonky, sur Maven Central (24 Mo). Un `.jar` s'ouvre comme un `.zip` ; dedans,
le `.txz` contient les dossiers `bin`, `lib` et `share`. Mets-les où tu veux
et indique ce dossier dans la variable `JUSTDO_PG` avant de lancer les tests.

`outils_pg.py` prépare cette base comme celle de Supabase (mêmes rôles, mêmes
droits de départ) et `outils_synchro.py` fait le lien avec l'app : un petit
serveur qui reconnaît le compte et sait tomber en panne au pire moment.

## L'heure dans les tests

Les tests des rappels fixent l'heure de la page à 15 h et simulent les
notifications (`HORLOGE`, et `horloge_le` pour choisir aussi la date) : rien
ne s'affiche à l'écran. `avance(b, 300)` (avec `AVANCE`) fait passer cinq
minutes d'un coup, pour les minuteurs.

## Écrire un nouveau test

Copie un fichier `t_*.py` existant. Les outils communs sont dans
`outils.py` (adresse du site, version, faux Supabase…), ceux des cartes de
révision dans `outils_cartes.py` et le pilote de Chrome dans `cdp.py`.
`outils_appli.py` ouvre l'appli comme une vraie fenêtre (la croix rouge, du
temps qui passe, rouvrir), `outils_semaine.py` invente une semaine de lycéen
et `outils_reprise.py` remplace une version par une autre à la même adresse.
Un test se termine par `sys.exit(1)` s'il a vu une erreur. Sur la première ligne, `# @reseau` marque un test qui utilise
Internet, `# @version-1.3.0` (ou `1.7.0`, `1.9.0` à `1.13.0`, `1.15.0`) un test qui a
besoin de cette ancienne version, `# @postgres` un test qui a besoin d'un
PostgreSQL, et `# @seul` un test qui mesure des durées : il passe après les
autres. Un test long peut être coupé avec `# @parties-3` :
le lanceur fait passer ses trois parties en même temps (`if partie(1):`… dans
le fichier).
