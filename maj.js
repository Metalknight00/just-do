/* ==========================================================================
   Just do - Fenetre des nouveautes (v1.5.0)
   S'affiche une seule fois par version publiee, sur chaque appareil.
   Pour annoncer une version : ajoute un bloc en HAUT de NOTES, puis
   mets le meme numero dans index.html (?v=...) et sw.js.
   Un element { need: 'discord', text: '...' } et la fenetre
   "Rejoins-nous" (une seule fois, a la 2e visite) ne s'affichent que
   si un lien Discord est defini dans app.js (DISCORD_URL).
   ========================================================================== */
(function () {
  'use strict';

  var K_SEEN = 'justdo-seen-version';
  var MAX_SHOWN = 3;
  /* Utilisateur qui avait deja l'appli avant cette fenetre : on lui
     montre ce qui est sorti apres cette version. */
  var BEFORE_POPUP = '1.0.3';

  var NOTES = [
    {
      v: '1.19.0',
      hero: 'jour',
      fr: {
        title: 'Réussis ta journée',
        items: [
          'Ton planning te propose 1 à 3 tâches importantes, et tu en changes ' +
          'si tu veux. Fais-les, et ta journée est réussie : le reste est du ' +
          'bonus.',
          'Chaque journée réussie garde une étoile, dans ta semaine et dans ' +
          'Progrès. Tes amis la voient aussi, jamais le nom de tes tâches. Tu ' +
          'peux le refuser dans l\'onglet Amis.',
          'Rien fait hier ? Aujourd\'hui, 10 minutes suffisent. Ton plan ' +
          'normal reste à un toucher.',
          'Un contrôle se note en deux étapes : la matière et la date, puis ' +
          'un programme déjà prêt.',
          'Envie de faire simple ? Le mode minimal montre une seule tâche par ' +
          'jour et un bouton « 5 minutes ». Il est dans Paramètres, partie ' +
          'Affichage.',
          'Rappels, export et réglages de la semaine sont rangés dans le ' +
          'bouton « Plus » du planning.'
        ]
      },
      en: {
        title: 'Win your day',
        items: [
          'Your plan suggests 1 to 3 important tasks, and you can swap them. ' +
          'Do them and you win the day: the rest is a bonus.',
          'Every day you win keeps a star, in your week and in Progress. Your ' +
          'friends see it too, never the names of your tasks. You can say no ' +
          'in the Friends tab.',
          'Nothing done yesterday? Today, 10 minutes are enough. Your usual ' +
          'plan is one tap away.',
          'A test is added in two steps: the subject and the date, then a ' +
          'programme that is ready for you.',
          'Want to keep it simple? Minimal mode shows one task a day and a ' +
          '"5 minutes" button. Find it in Settings, under Display.',
          'Reminders, export and week settings now live in the "More" button ' +
          'of your plan.'
        ]
      }
    },
    {
      v: '1.15.0',
      fr: {
        title: 'Tes cartes de révision se rangent par thème',
        items: [
          'Donne un thème à tes paquets (SVT, Histoire…) : ils se regroupent ' +
          'tout seuls dans la liste.',
          '« Ranger » change le thème de plusieurs paquets d\'un coup.',
          'Révise un seul thème, ou replie ceux dont tu n\'as pas besoin.'
        ]
      },
      en: {
        title: 'Sort your flashcards by topic',
        items: [
          'Give your decks a topic (Biology, History…) and they group ' +
          'themselves in the list.',
          '"Sort" changes the topic of several decks at once.',
          'Review a single topic, or fold the ones you don\'t need.'
        ]
      }
    },
    {
      v: '1.14.0',
      hero: 'plage',
      fr: {
        title: 'Ton planning et ton Pomodoro avancent ensemble',
        items: [
          'Une plage de travail te dit quoi faire : un devoir, un contrôle ' +
          'qui approche ou la matière du prochain cours. Lance le Pomodoro ' +
          'de là : elle se coche quand tout est fait.',
          'Ta semaine s\'affiche en grille, heure par heure, et tu la règles ' +
          'en quelques questions, avec l\'aperçu en direct.',
          'La pause longue arrive au bon moment : tous les 4 pomodoros, ou le ' +
          'nombre que tu choisis. Le temps de pause est compté à part.',
          'Sur ordinateur, fermer l\'app met ton focus en pause. Tu reprends ' +
          'où tu en étais.',
          'Avec tes amis : un objectif commun chaque semaine, où chaque jour ' +
          'actif compte pour le groupe. Et ton lien d\'invitation marche du ' +
          'premier coup, même pour quelqu\'un qui découvre l\'app.'
        ]
      },
      en: {
        title: 'Your plan and your Pomodoro now work together',
        items: [
          'A work block tells you what to do: homework, an upcoming test or ' +
          'the subject of your next class. Start the Pomodoro from there: ' +
          'it gets ticked when everything is done.',
          'Your week shows as an hour-by-hour grid, and you set it up with ' +
          'a few questions and a live preview.',
          'The long break comes at the right time: every 4 pomodoros, or the ' +
          'number you choose. Break time is counted separately.',
          'On a computer, closing the app pauses your focus. You pick up ' +
          'where you left off.',
          'With your friends: one shared goal every week, where each active ' +
          'day counts for the group. And your invite link works first time, ' +
          'even for someone who is new to the app.'
        ]
      }
    },
    {
      v: '1.13.0',
      fr: {
        title: 'Ton emploi du temps s\'importe beaucoup mieux',
        items: [
          'Le PDF de Pronote est accepté : l\'app lit directement son texte. ' +
          'S\'il a plusieurs pages, tu choisis la bonne.',
          'Les captures d\'écran sont bien mieux lues : les heures, les ' +
          'salles, et les cours qui changent entre semaine A et semaine B.',
          'Un seul bouton pour tout : image, PDF ou fichier .ics. L\'app ' +
          'reconnaît le fichier toute seule.',
          'Si un fichier ne marche pas, elle te dit pourquoi, et tes cours ' +
          'déjà enregistrés restent en place.',
          'Importé pendant les vacances ? L\'app te dit quand tes cours ' +
          'reviennent dans ton planning.'
        ]
      },
      en: {
        title: 'Importing your timetable works much better',
        items: [
          'PDF timetables are accepted: the app reads their text directly. ' +
          'If there are several pages, you pick the right one.',
          'Screenshots are read much better: times, rooms, and classes that ' +
          'change between week A and week B.',
          'One button for everything: image, PDF or .ics file. The app ' +
          'recognises the file by itself.',
          'If a file does not work, it tells you why, and the classes you ' +
          'already saved stay in place.',
          'Imported during the holidays? The app tells you when your ' +
          'classes come back to your plan.'
        ]
      }
    },
    {
      v: '1.12.0',
      hero: 'cartes',
      fr: {
        title: 'Tes cartes de révision : apprends une fois, retiens longtemps',
        items: [
          'Nouvel onglet « Cartes » dans Focus : la question d\'un côté, la ' +
          'réponse de l\'autre. L\'app te remontre chaque carte au moment ' +
          'où tu risques de l\'oublier.',
          'Après chaque réponse, dis si c\'était raté, difficile, correct ' +
          'ou facile. Mieux tu connais une carte, plus elle attend avant ' +
          'de revenir.',
          'Crée tes cartes une par une, ou colle toute une liste d\'un ' +
          'coup, même venue d\'Excel, de Quizlet ou d\'Anki.',
          'Un contrôle ? Relie-lui un paquet : l\'app répartit les cartes ' +
          'pour que tu les voies toutes avant, et une dernière fois dans ' +
          'les 3 derniers jours.',
          'Réviser tes cartes compte pour ta série : 5 minutes, ou toutes ' +
          'celles du jour en 2 minutes au moins.',
          'Avec un compte, tes cartes te suivent sur ton téléphone et ton ' +
          'ordinateur. Et tout marche sans Internet.'
        ]
      },
      en: {
        title: 'Your flashcards: learn once, remember for long',
        items: [
          'New "Cards" tab in Focus: the question on one side, the answer ' +
          'on the other. The app shows you each card again when you are ' +
          'about to forget it.',
          'After each answer, tap "Again", "Hard", "Good" or "Easy". The ' +
          'better you know a card, the longer it waits before coming back.',
          'Create your cards one by one, or paste a whole list at once, ' +
          'even from Excel, Quizlet or Anki.',
          'Got a test? Link a deck to it: the app spreads the cards out so ' +
          'that you see them all before, and one last time in the final 3 ' +
          'days.',
          'Reviewing your cards counts for your streak: 5 minutes, or all ' +
          'of today\'s in at least 2 minutes.',
          'With an account, your cards follow you on your phone and your ' +
          'computer. And it all works without Internet.'
        ]
      }
    },
    {
      v: '1.11.0',
      hero: 'stress',
      fr: {
        title: 'Un contrôle ? Donne la date, l\'app s\'occupe du reste',
        items: [
          'Écris «\u00a0contrôle de maths vendredi\u00a0» : l\'app place tes ' +
          'révisions, te dit quoi faire à chacune, et replace toute seule ' +
          'celle que tu as manquée.',
          'Pas envie de t\'y mettre ? Dans Focus, lance juste 5 minutes. ' +
          'Après, tu arrêtes ou tu continues. Les minutes faites sont ' +
          'toujours gardées.',
          'Pluie, vagues, forêt, café… : de vrais sons pendant ton focus. Et ' +
          'le mode moine compte combien de fois tu sors de l\'app.',
          'Ta journée, en plus clair : ce que tu fais maintenant, ce qu\'il ' +
          'te reste à faire, puis la suite. Les réglages sont en bas, dans ' +
          '«\u00a0Réglages du planning\u00a0».',
          'Écris «\u00a0maths demain 17h\u00a0» : la tâche se met au bon jour ' +
          'et à la bonne heure.',
          'Ton emploi du temps en une minute : glisse ton doigt sur tes ' +
          'heures de cours, c\'est tout.',
          'Et aussi : 21 succès dans Progrès, des comptes à rebours sur ' +
          'l\'accueil, et des raccourcis en gardant le doigt sur l\'icône ' +
          'de Just do.'
        ]
      },
      en: {
        title: 'Got a test? Give the date, the app does the rest',
        items: [
          'Type "maths test friday": the app places your study sessions, ' +
          'tells you what to do in each one, and moves the one you missed ' +
          'by itself.',
          'Not feeling it? In Focus, start just 5 minutes. Then stop or ' +
          'keep going. The minutes you did are always saved.',
          'Rain, waves, forest, café…: real sounds during your focus. And ' +
          'monk mode counts how many times you leave the app.',
          'Your day, made clearer: what you are doing now, what is left to ' +
          'do, then what comes next. The settings are at the bottom, in ' +
          '"Schedule settings".',
          'Type "maths tomorrow 5pm": the task goes to the right day and ' +
          'time.',
          'Your timetable in a minute: swipe over your class hours, ' +
          'that\'s it.',
          'Also: 21 achievements in Progress, countdowns on the home ' +
          'screen, and shortcuts when you long-press the Just do icon.'
        ]
      }
    },
    {
      v: '1.10.0',
      hero: 'score',
      fr: {
        title: 'Tes tableaux, à ta façon',
        items: [
          'Crée jusqu\'à 5 tableaux à toi : lecture, code de la route, eau, ' +
          'anglais… Chacun a sa couleur et son icône. Dans le menu, touche ' +
          '« + Nouveau tableau ».',
          'Sur téléphone, tous tes tableaux sont maintenant en haut de ' +
          'l\'onglet Suivi, avec un « + » pour en ajouter un.',
          'Nouveau type « En nombre » : un score, comme 32 sur 40, ou une ' +
          'quantité, comme 20 pages. Tu peux noter plusieurs scores le même ' +
          'jour, et une courbe montre ta progression vers ton objectif.',
          'Tu avais déjà un tableau ? Il est gardé avec toutes ses notes, et ' +
          'tu peux maintenant changer son type : ouvre-le, puis « Modifier ».',
          'Tes tableaux sont aussi sur l\'accueil et dans le bilan de la ' +
          'semaine.'
        ]
      },
      en: {
        title: 'Your trackers, your way',
        items: [
          'Create up to 5 trackers of your own: reading, driving theory, ' +
          'water, languages… Each one has its colour and icon. In the menu, ' +
          'tap "+ New tracker".',
          'On phones, all your trackers are now at the top of the Track ' +
          'tab, with a "+" to add one.',
          'New type "A number": a score, like 32 out of 40, or a quantity, ' +
          'like 20 pages. You can log several scores on the same day, and a ' +
          'curve shows your progress towards your goal.',
          'Already had a tracker? It is kept with all its entries, and you ' +
          'can now change its type: open it, then "Edit".',
          'Your trackers are also on the home page and in the weekly recap.'
        ]
      }
    },
    {
      v: '1.9.0',
      hero: 'exam',
      fr: {
        title: 'Tes contrôles, préparés à temps',
        items: [
          'Note un contrôle, avec sa matière et sa date : tes révisions se ' +
          'placent toutes seules 7, 3 et 1 jours avant, et plus tôt pour un ' +
          'examen. C\'est dans Planifier, « J\'ai un contrôle ».',
          'Chaque révision prend une place libre de ta journée : après les ' +
          'cours, jamais pendant le sport ou un repas. Si les rappels sont ' +
          'activés, une notification te prévient à l\'heure.',
          'Une révision manquée ? Touche « Replacer » : elle trouve un autre ' +
          'moment avant le contrôle.',
          'Le compte à rebours est sur l\'accueil, et tes contrôles sont ' +
          'marqués dans la semaine et dans le mois.',
          'Et aussi : une tâche à heure fixe a maintenant sa place dans ta ' +
          'journée, et la semaine n\'est plus coupée sur les petits écrans ' +
          'd\'ordinateur.'
        ]
      },
      en: {
        title: 'Ready for your tests, in time',
        items: [
          'Add a test with its subject and date: your study sessions are ' +
          'placed by themselves 7, 3 and 1 days before, and earlier for an ' +
          'exam. It is in Plan, "I have a test".',
          'Each session takes a free moment of your day: after classes, ' +
          'never during a workout or a meal. If reminders are on, a ' +
          'notification tells you when it is time.',
          'Missed a session? Tap "Reschedule": it finds another moment ' +
          'before the test.',
          'The countdown is on the home page, and your tests are marked in ' +
          'the week and in the month.',
          'Also: a task with a set time now has its place in your day, and ' +
          'the week is no longer cut off on small computer screens.'
        ]
      }
    },
    {
      v: '1.8.0',
      hero: 'notif',
      fr: {
        title: 'Ce que tu as à faire, au bon moment',
        items: [
          'Rappels du planning, même quand Just do est fermé : une ' +
          'notification quand il est l\'heure de réviser, de bouger ou de ' +
          'faire une tâche, sur ton téléphone et sur ton ordinateur. ' +
          'Active-les sur chaque appareil : Planifier, puis « Rappels ».',
          'Le matin à 8 h, ton programme du jour. Et à la fin d\'un focus ' +
          'ou d\'une pause, une notification te prévient aussi. Tout se ' +
          'règle dans Paramètres, Rappels.',
          'Liste ou Planning : note ce que tu dois faire et coche, ou garde ' +
          'ta journée heure par heure. Dans la liste, une étoile pour tes 3 ' +
          'tâches importantes, et ce qui n\'est pas fini passe au lendemain.',
          'Vacances : choisis ta zone (A, B, C, Corse ou outre-mer) ou ' +
          'ajoute tes propres périodes. Tes cours disparaissent du planning ' +
          'pendant ce temps.',
          'Sonneries : un son pour la fin du focus, un autre pour la fin de ' +
          'la pause, parmi 8 sons ou ta propre musique. Focus, puis Réglages.',
          'Ta première action du jour allume la flamme : ta série monte ' +
          'sous tes yeux.',
          'Et aussi : plusieurs sports le même jour, une photo d\'emploi du ' +
          'temps bien mieux lue, « Exporter » pour partager ta journée en ' +
          'image, et tes appareils qui se mettent à jour sans recharger.'
        ]
      },
      en: {
        title: 'What you have to do, at the right time',
        items: [
          'Schedule reminders, even when Just do is closed: a notification ' +
          'when it\'s time to study, move or do a task, on your phone and ' +
          'your computer. Turn them on on each device: Plan, then ' +
          '"Reminders".',
          'At 8 in the morning, your day at a glance. And when a focus or a ' +
          'break ends, a notification tells you too. It is all in Settings, ' +
          'Reminders.',
          'List or Schedule: write what you have to do and tick it, or keep ' +
          'your day hour by hour. In the list, a star for your top 3, and ' +
          'what is not done moves to the next day.',
          'Holidays: pick your French school zone or add your own periods. ' +
          'Your classes leave the schedule during that time.',
          'Sounds: one for the end of focus, another for the end of a ' +
          'break, from 8 sounds or your own music. Focus, then Settings.',
          'Your first action of the day lights the flame: your streak goes ' +
          'up before your eyes.',
          'Also: several workouts on the same day, timetable photos read ' +
          'much better, "Export" to share your day as an image, and devices ' +
          'that stay in sync without reloading.'
        ]
      }
    },
    {
      v: '1.7.0',
      hero: 'board',
      fr: {
        title: 'Le classement entre amis',
        items: [
          'Nouvel onglet « Amis » dans le Classement : toi et tes amis, ' +
          'avec vos séries, vos points et vos rangs côte à côte.',
          'Ajoute un ami avec son code (8 caractères), ou envoie-lui ton ' +
          'lien : il l\'ouvre avec son compte, et vous vous voyez.',
          'Rien de public : seuls tes amis te voient. Tu peux retirer un ' +
          'ami ou changer de code quand tu veux.'
        ]
      },
      en: {
        title: 'The friends leaderboard',
        items: [
          'New "Friends" tab in the Leaderboard: you and your friends, ' +
          'with your streaks, points and ranks side by side.',
          'Add a friend with their code (8 characters), or send them your ' +
          'link: they open it with their account, and you see each other.',
          'Nothing public: only your friends see you. You can remove a ' +
          'friend or change your code at any time.'
        ]
      }
    },
    {
      v: '1.6.0',
      hero: 'tabs',
      fr: {
        title: 'Ta série, ton vœu, ton classement',
        quote: '« Chaque action est un vote pour la personne que tu veux devenir. » James Clear',
        items: [
          'Une app plus simple : 4 onglets en bas. Aujourd\'hui (ta journée), ' +
          'Suivi (tes habitudes), Focus (Pomodoro et méthodes) et Progrès ' +
          '(ta série, ton vœu, ton rang, ton bilan).',
          'Une seule série, avec des jokers : un jour compte dès que tu fais ' +
          'une action. Tous les 7 jours d\'affilée, tu gagnes un joker (2 au ' +
          'maximum) qui sauve ta série si tu rates un jour. Ensuite : jamais ' +
          'deux fois.',
          'Ton vœu : écris qui tu veux devenir. Chaque action est un vote ' +
          'pour lui, et Just do te le rappelle de temps en temps.',
          'Le bilan de la semaine, le dimanche soir, à télécharger en image, ' +
          'et le classement : publie ton rang avec le pseudo de ton compte.',
          'Planifier : un bouton Focus sur chaque créneau, le « Si… alors… » ' +
          'et l\'ajout de tes créneaux à l\'agenda du téléphone.',
          'Des rappels même appli fermée : un le soir si ta série est en ' +
          'danger, et ton bilan le dimanche. Paramètres > Rappels.'
        ]
      },
      en: {
        title: 'Your streak, your vow, your leaderboard',
        quote: '"Every action is a vote for the person you want to become." James Clear',
        items: [
          'A simpler app: 4 tabs at the bottom. Today (your day), Track ' +
          '(your habits), Focus (Pomodoro and methods) and Progress (your ' +
          'streak, your vow, your rank, your recap).',
          'One streak, with jokers: a day counts as soon as you take one ' +
          'action. Every 7 days in a row, you earn a joker (2 max) that ' +
          'saves your streak if you miss a day. Then: never twice.',
          'Your vow: write who you want to become. Every action is a vote ' +
          'for it, and Just do reminds you of it now and then.',
          'The weekly recap, on Sunday evening, to download as an image, ' +
          'and the leaderboard: post your rank with your account username.',
          'Plan: a Focus button on every slot, "If… then…" and adding your ' +
          'slots to your phone calendar.',
          'Reminders even when the app is closed: one in the evening if ' +
          'your streak is in danger, and your recap on Sunday. Settings > ' +
          'Reminders.'
        ]
      }
    },
    {
      v: '1.5.0',
      fr: {
        title: 'Rappels, Pomodoro et nouvelles matières',
        items: [
          'Rappels : Just do te prévient quand un créneau de ton ' +
          'planning commence (bouton « Rappels » dans Planifier). Ça ' +
          'marche tant que l\'appli est ouverte, même en arrière-plan.',
          'Lancer un Pomodoro : un bouton sous « En ce moment » et dans ' +
          'chaque créneau de travail démarre une session de concentration.',
          'Méthodes de révision pour la Physique-chimie, les SVT, le ' +
          'Français et la Philosophie, et de nouvelles ressources.',
          'Compte : « Mot de passe oublié ? » pour recevoir un lien par ' +
          'e-mail, et « Supprimer mon compte » quand tu veux.'
        ]
      },
      en: {
        title: 'Reminders, Pomodoro and new subjects',
        items: [
          'Reminders: Just do lets you know when a slot of your plan ' +
          'starts ("Reminders" button in Plan). It works while the app ' +
          'is open, even in the background.',
          'Start a Pomodoro: a button under "Right now" and in every ' +
          'study slot starts a focus session.',
          'Study methods for Physics-chemistry, Biology, French and ' +
          'Philosophy, plus new resources.',
          'Account: "Forgot your password?" to get a link by email, and ' +
          '"Delete my account" whenever you want.'
        ]
      }
    },
    {
      v: '1.4.0',
      fr: {
        title: 'Ton emploi du temps devient ton plan',
        items: [
          'Planifier la discipline : prends ton emploi du temps en ' +
          'photo, ou importe le fichier .ics de Pronote ou de ton ENT. ' +
          'L\'app repère tes cours, tu vérifies. La photo reste sur ' +
          'ton téléphone.',
          'Ta journée se construit du réveil au coucher autour de tes ' +
          'cours : repas, trajets, sport, loisirs et révisions.',
          'Vues Jour, Semaine et Mois, sur n\'importe quelle date. ' +
          'Programme des tâches à l\'avance, puis coche-les.',
          '« En ce moment » : ce que tu dois faire à cette heure-ci ' +
          'est mis en avant.',
          'Un tuto animé explique tout : bouton « Tuto » dans Planifier.',
          'Écran de lancement avec l\'ouroboros, et Sisyphe pousse son ' +
          'rocher quand la connexion traîne.',
          'Paramètres : sauvegarde de ta progression dans un fichier, ' +
          'et page de confidentialité.'
        ]
      },
      en: {
        title: 'Your timetable becomes your plan',
        items: [
          'Plan your discipline: snap a photo of your timetable, or ' +
          'import an .ics calendar file. The app finds your classes, ' +
          'you check them. The photo stays on your phone.',
          'Your day is built from waking up to bedtime around your ' +
          'classes: meals, commute, workouts, free time and study.',
          'Day, Week and Month views, on any date. Schedule tasks in ' +
          'advance, then tick them off.',
          '"Right now": what you should be doing at this hour is ' +
          'highlighted.',
          'An animated tutorial explains everything: "Tutorial" button ' +
          'in Plan.',
          'Launch screen with the ouroboros, and Sisyphus pushes his ' +
          'boulder when the connection lags.',
          'Settings: back up your progress to a file, and a privacy ' +
          'page.'
        ]
      }
    },
    {
      v: '1.3.0',
      fr: {
        title: 'Planning et fluidité',
        items: [
          'Planifier la discipline refaite : l\'app te propose des ' +
          'plages de concentration selon ton rythme, et c\'est toi ' +
          'qui écris tes tâches.',
          'Ta semaine type se répète chaque semaine. Tu peux modifier ' +
          'une plage, ou la retirer pour une seule journée.',
          'Les journées s\'affichent en pile de cartes que tu fais ' +
          'glisser.',
          'Sur téléphone : glisser pour changer de page, barre du haut ' +
          'qui se masque quand tu défiles, et le bouton retour ramène ' +
          'à l\'Accueil.',
          'Animations plus fluides et retour visuel au toucher.',
          'Mode Performance respecté par tous les nouveaux effets.'
        ]
      },
      en: {
        title: 'Planning and smoothness',
        items: [
          'Plan Discipline rebuilt: the app suggests focus blocks ' +
          'that fit your rhythm, and you write your own tasks.',
          'Your typical week repeats every week. You can edit a ' +
          'block, or remove it for a single day.',
          'Days are shown as a stack of cards you can swipe.',
          'On phones: swipe to change page, the top bar hides when ' +
          'you scroll, and the back button takes you Home.',
          'Smoother animations and visual feedback when you touch.',
          'Performance Mode is respected by every new effect.'
        ]
      }
    },
    {
      v: '1.2.0',
      fr: {
        title: 'Écran d\'accueil',
        items: [
          'Nouvel écran d\'accueil : toutes tes applications au même ' +
          'endroit.',
          'Planifier la discipline est mis en avant, en haut de ' +
          'l\'accueil et du menu.',
          'Sur téléphone, l\'onglet Accueil remplace le Menu dans la ' +
          'barre du bas.',
          { need: 'discord', text: 'Lien vers la communauté Discord ' +
            'dans l\'accueil et les Paramètres.' },
          'Une fenêtre comme celle-ci t\'annonce désormais chaque ' +
          'mise à jour.'
        ]
      },
      en: {
        title: 'Home screen',
        items: [
          'New home screen: all your apps in one place.',
          'Plan Discipline is now front and centre, at the top of ' +
          'the home screen and the menu.',
          'On phones, the Home tab replaces Menu in the bottom bar.',
          { need: 'discord', text: 'Link to the Discord community on ' +
            'the home screen and in Settings.' },
          'A window like this one now tells you about every update.'
        ]
      }
    },
    {
      v: '1.1.0',
      fr: {
        title: 'Pomodoro et points',
        items: [
          'Notification en fin de session Pomodoro, même si l\'onglet ' +
          'est caché (à activer dans les réglages du Pomodoro).',
          'Statistiques du Pomodoro : aujourd\'hui, cette semaine, ' +
          'depuis le début et les 7 derniers jours.',
          'Bruit blanc ou brun pendant le focus, avec son volume ' +
          '(désactivé par défaut).',
          'Points plus justes : le bonus de série compte jour par ' +
          'jour, jusqu\'à x2.',
          'Compte Cloud sur un nouveau serveur : si tu avais un ' +
          'compte, crée-en un nouveau. Les données de ton appareil ' +
          'sont gardées.',
          'Plus de compteur de visites externe sur le site.'
        ]
      },
      en: {
        title: 'Pomodoro and points',
        items: [
          'Notification when a Pomodoro session ends, even if the tab ' +
          'is hidden (turn it on in the Pomodoro settings).',
          'Pomodoro statistics: today, this week, all time and the ' +
          'last 7 days.',
          'White or brown noise during focus, with its own volume ' +
          '(off by default).',
          'Fairer points: the streak bonus counts day by day, up ' +
          'to x2.',
          'Cloud account on a new server: if you had an account, ' +
          'create a new one. The data on your device is kept.',
          'No more outside visit counter on the site.'
        ]
      }
    }
  ];

  var TX = {
    fr: { kicker: 'Mise à jour', head: 'Nouveautés', ok: 'Compris' },
    en: { kicker: 'Update', head: 'What\'s new', ok: 'Got it' }
  };

  var overlay = null;
  var closing = false;

  function lang() {
    try {
      return localStorage.getItem('justdo-lang') === 'en' ? 'en' : 'fr';
    } catch (e) { return 'fr'; }
  }

  function getSeen() {
    try { return localStorage.getItem(K_SEEN); } catch (e) { return null; }
  }
  function setSeen(v) {
    try { localStorage.setItem(K_SEEN, v); } catch (e) {}
  }
  function hasLang() {
    try { return localStorage.getItem('justdo-lang') !== null; }
    catch (e) { return false; }
  }
  function hasDiscord() {
    var a = window.justdoApp;
    return !!(a && a.discordUrl && a.discordUrl());
  }

  /* Compare deux versions "1.0.3". Renvoie >0 si a est plus recente. */
  function cmp(a, b) {
    var x = String(a).split('.');
    var y = String(b).split('.');
    for (var i = 0; i < 3; i++) {
      var d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0);
      if (d !== 0) return d;
    }
    return 0;
  }

  /* espaces insecables avant : ; ! ? » et apres « */
  function esc(s) {
    return String(s).replace(/ ([:;!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')
      .replace(/[&<>"']/g, function (c) {
      return {
        '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#39;'
      }[c];
    });
  }

  function itemText(it) {
    if (typeof it === 'string') return it;
    if (it && it.need === 'discord') return hasDiscord() ? it.text : null;
    return it && it.text ? it.text : null;
  }

  function sectionHtml(note, L, first) {
    var c = note[L];
    var items = c.items.map(itemText).filter(Boolean).map(function (it) {
      return '<li><i class="maj-dot"></i><span>' + esc(it) +
        '</span></li>';
    }).join('');
    return '<div class="maj-sec' + (first ? ' first' : '') + '">' +
      '<div class="maj-ver">' +
      '<span class="maj-v">v' + esc(note.v) + '</span>' +
      '<span class="maj-t">' + esc(c.title) + '</span>' +
      '</div>' +
      (c.quote ? '<blockquote class="maj-quote">' + esc(c.quote) + '</blockquote>' : '') +
      '<ul class="maj-list">' + items + '</ul>' +
      '</div>';
  }

  /* Annonce v1.4 : les icones des onglets et de Planifier entrent une a
     une, puis respirent ; Progres bascule entre rouge et vert. */
  function tabsHero() {
    var ic = [
      ['#f0b438', '<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
      ['#9aa4ff', '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'],
      ['#6fe0a8', '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/>' +
        '<rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'],
      ['#ff8a5c', '<circle cx="12" cy="13" r="7"/><path d="M12 13V9M10 3h4"/>'],
      ['prog', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>']
    ];
    return '<div class="mjt" aria-hidden="true">' + ic.map(function (x, i) {
      return '<span class="mjt-i' + (x[0] === 'prog' ? ' prog' : '') + '" style="--i:' + i +
        (x[0] === 'prog' ? '' : ';--c:' + x[0]) + '"><svg viewBox="0 0 24 24">' + x[1] + '</svg></span>';
    }).join('') + '</div>';
  }

  /* Annonce du planning utile (v1.14.0) : les deux pomodoros d'une plage se
     font, elle se coche, et l'objectif des amis avance. */
  function plageHero(L) {
    var fr = L !== 'en';
    return '<div class="mjp" aria-hidden="true"><div class="mjp-c"><span class="mjp-h"><b>17:30</b>18:30</span>' +
      '<span class="mjp-t"><b>' + esc(fr ? 'Exercices de maths' : 'Maths exercises') + '</b><span class="mjp-d">' +
      '<i></i><i></i>2 pomodoros</span></span><span class="mjp-k">' +
      '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span></div>' +
      '<div class="mjp-g"><span>' + esc(fr ? 'Avec tes amis' : 'With your friends') + '</span><i><u></u></i></div></div>';
  }

  /* Annonce de la journee reussie (v1.16.0) : les trois importantes se
     cochent, un arc d'or chacune, puis l'etoile. */
  function jourHero(L) {
    var fr = L !== 'en';
    var arcs = ['M69.48 8.87 A52 52 0 0 1 109.53 78.22', 'M100.05 93.33 A52 52 0 0 1 19.95 93.33',
      'M10.47 78.22 A52 52 0 0 1 50.52 8.87'];
    var li = (fr ? ['DM de maths', 'Vocabulaire', '20 min de sport'] : ['Maths homework', 'Vocabulary', '20 min workout']);
    return '<div class="mjr" aria-hidden="true"><svg class="mjr-r" viewBox="0 0 120 120"><defs><linearGradient id="mjr-or" ' +
      'x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe9b9"/><stop offset=".5" stop-color="#e0bb62"/>' +
      '<stop offset="1" stop-color="#b98d35"/></linearGradient></defs>' + arcs.map(function (d, i) {
      return '<path d="' + d + '"/><path class="ok" style="--i:' + i + '" d="' + d + '"/>';
    }).join('') + '<path class="st" d="M60 33l8.100 16.500 18.100 2.500-13.100 12.800 3.100 18.100L60 74.400l-16.200 8.500 3.100-18.100-13.100-12.800 ' +
      '18.100-2.500z"/></svg><div class="mjr-l">' + li.map(function (x, i) {
      return '<span style="--i:' + i + '"><i><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></i>' + esc(x) + '</span>';
    }).join('') + '</div></div>';
  }

  /* Annonce des cartes de revision (v1.12.0) : la carte se retourne, puis
     on dit si on s'en souvenait. */
  function cartesHero(L) {
    var fr = L !== 'en';
    return '<div class="mjc" aria-hidden="true"><div class="mjc-p"><i></i><i></i>' +
      '<div class="mjc-c"><b>' + esc(fr ? 'Capitale du Japon ?' : 'Capital of Japan?') +
      '</b><b class="a">Tokyo</b></div></div><div class="mjc-n">' +
      [['#ff6b70', 'Raté', 'Again'], ['#f0b438', 'Difficile', 'Hard'],
        ['#2dd47b', 'Correct', 'Good'], ['#6cc4ff', 'Facile', 'Easy']].map(function (x) {
        return '<span style="--c:' + x[0] + '">' + esc(fr ? x[1] : x[2]) + '</span>';
      }).join('') + '</div></div>';
  }

  /* Annonce des tableaux « En nombre » (v1.10.0) : les scores montent
     jusqu'a passer l'objectif. */
  function scoreHero() {
    var pts = [[46, 100], [84, 86], [122, 92], [160, 68], [198, 75], [236, 52], [274, 30]];
    return '<div class="mjs" aria-hidden="true"><svg viewBox="0 0 300 116">' +
      '<path class="mjs-g" d="M36 44H290"/><text class="mjs-t" x="28" y="48.5" text-anchor="end">35</text>' +
      '<path class="mjs-l" pathLength="1" d="M' + pts.map(function (p) { return p.join(' '); }).join('L') + '"/>' +
      pts.map(function (p, i) {
        return '<circle class="mjs-p' + (i === pts.length - 1 ? ' win' : '') + '" style="--i:' + i +
          '" cx="' + p[0] + '" cy="' + p[1] + '" r="' + (i === pts.length - 1 ? 6 : 4) + '"/>';
      }).join('') + '<text class="mjs-v" x="274" y="17" text-anchor="middle">37/40</text></svg></div>';
  }

  /* Annonce des controles (v1.9.0) : les revisions se cochent une a une,
     jusqu'au jour du controle. */
  function examHero(L) {
    var fr = L !== 'en';
    var ok = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
    var step = function (i, c, ico, txt) {
      return '<span class="mjx-s' + c + '" style="--i:' + i + '"><i><svg viewBox="0 0 24 24">' +
        ico + '</svg></i><small>' + esc(txt) + '</small></span>';
    };
    return '<div class="mjx" aria-hidden="true">' + [7, 3, 1].map(function (n, i) {
      return step(i, '', ok, (fr ? 'J-' : 'D-') + n);
    }).join('') + step(3, ' mjx-e', '<path d="M12 5L2.5 9.5 12 14l9.5-4.5z"/>' +
      '<path d="M6.5 11.8V16c0 1.4 2.5 2.7 5.5 2.7s5.5-1.3 5.5-2.7v-4.2"/>',
      fr ? 'Contrôle' : 'Test') + '</div>';
  }

  /* Annonce des rappels (v1.8.0) : deux notifications arrivent l'une apres
     l'autre, comme sur le telephone. */
  function notifHero(L) {
    var fr = L !== 'en';
    var card = function (i, c, ico, title, sub) {
      return '<div class="mjn-c" style="--i:' + i + ';--c:' + c + '"><span class="mjn-i">' +
        '<svg viewBox="0 0 24 24">' + ico + '</svg></span><span class="mjn-t"><b>' + esc(title) +
        '</b><small>' + esc(sub) + '</small></span></div>';
    };
    return '<div class="mjn" aria-hidden="true">' +
      card(0, '#9aa4ff', '<path d="M5 5h9a3 3 0 0 1 3 3v11H8a3 3 0 0 1-3-3z"/><path d="M8 9h6M8 12.5h4"/>',
        fr ? 'Révisions maths' : 'Maths revision',
        fr ? 'C\'est l\'heure · 17:30 → 18:30' : 'It\'s time · 17:30 → 18:30') +
      card(1, '#ff7a7a', '<path d="M4 12h16M6.5 8v8M17.5 8v8"/>',
        fr ? 'Footing' : 'Running',
        fr ? 'Dans 10 min · 19:00 → 20:00' : 'In 10 min · 19:00 → 20:00') + '</div>';
  }

  /* Annonce des classements : deux Sisyphe (rang Obsession), l'un dore,
     l'autre rouge, poussent leur rocher cote a cote et se depassent
     tour a tour. Le sol defile, le "1" suit celui qui mene. */
  function sisyphe(c) {
    return '<g class="mjb-push">' +
      '<g transform="translate(4.6 8.9)"><g class="mjb-rock">' +
      '<circle cx="86" cy="46" r="21" fill="#0b0905" ' +
      'stroke="' + c + '" stroke-width="2.8"/>' +
      '<path d="M74 36 L86 46 L98 38 M86 46 L82 60" stroke="' + c +
      '" stroke-width="1.8" fill="none"/></g></g>' +
      '<g stroke="' + c + '" stroke-width="3.4" stroke-linecap="round" ' +
      'stroke-linejoin="round" fill="none">' +
      '<circle cx="52" cy="66" r="7.5" fill="#07070c"/>' +
      '<line x1="52" y1="74" x2="40" y2="94"/>' +
      '<path d="M48 78 L66 64 L72 56"/><path d="M46 82 L68 72 L76 62"/>' +
      '<path class="mjb-leg a" d="M40 94 L56 90 L58 100"/>' +
      '<path class="mjb-leg b" d="M40 94 L26 112"/></g></g>';
  }
  function lane(c, cls, y) {
    return '<g transform="translate(0 ' + y + ')">' +
      '<line class="mjb-gr" x1="-40" y1="0" x2="420" y2="0" stroke="' + c +
      '"/><line class="mjb-gr2" x1="-40" y1="6" x2="420" y2="6" stroke="' + c +
      '"/>' +
      '<g class="mjb-run ' + cls + '">' +
      '<g transform="translate(150 0) scale(.62) rotate(27.4) translate(-26 -112)">' +
      sisyphe(c) + '</g>' +
      '<g class="mjb-one" transform="translate(202 -52)">' +
      '<circle r="11" fill="' + c + '"/><text y="4.5" text-anchor="middle" ' +
      'fill="#07070c">1</text></g>' +
      '</g></g>';
  }
  function boardHero() {
    return '<div class="mjb" aria-hidden="true">' +
      '<svg viewBox="0 0 340 170">' +
      '<defs><radialGradient id="mjb-g" cx="50%" cy="60%" r="60%">' +
      '<stop offset="0%" stop-color="#ffd479" stop-opacity=".16"/>' +
      '<stop offset="100%" stop-color="#ffd479" stop-opacity="0"/>' +
      '</radialGradient></defs>' +
      '<rect width="340" height="170" fill="url(#mjb-g)"/>' +
      '<g transform="translate(-20 8) rotate(-12 170 85)">' +
      lane('#ff5a5f', 'red', 72) + lane('#ffd479', 'gold', 132) +
      '</g></svg></div>';
  }

  /* Annonce des controles bien prepares (v1.11.0) : la veille, sans rien. Il se tient la tete,
     regarde l'heure, puis laisse tomber le front sur sa feuille. */
  function stressHero(L) {
    var en = L === 'en';
    var drop = function (x, y, cls) {
      return '<path class="mje-drop ' + cls + '" d="M' + x + ' ' + y +
        'c2.6 3.6 3.4 5 3.4 6.4a3.4 3.4 0 0 1-6.8 0c0-1.4.8-2.8 3.4-6.4z"/>';
    };
    return '<div class="mje" aria-hidden="true"><svg viewBox="0 0 300 146">' +
      '<defs><clipPath id="mje-c"><path d="M0 0H300V105H0z"/></clipPath></defs>' +
      '<path class="mje-floor" d="M28 141H272"/>' +
      /* calendrier : demain */
      '<g class="mje-cal"><rect x="26" y="20" width="50" height="46" rx="7"/>' +
      '<path class="band" d="M26 34V27a7 7 0 0 1 7-7h36a7 7 0 0 1 7 7v7z"/>' +
      '<path d="M38 16v7M64 16v7"/>' +
      '<text class="s" x="51" y="31" text-anchor="middle">' + (en ? 'TEST' : 'ÉVAL') + '</text>' +
      '<text class="b' + (en ? ' en' : '') + '" x="51" y="' + (en ? 54.5 : 56) + '" text-anchor="middle">' +
      (en ? '1 day' : 'J-1') + '</text></g>' +
      /* horloge qui file */
      '<g class="mje-clock"><circle cx="248" cy="42" r="19"/>' +
      '<path class="h" d="M248 42l7 5"/><path class="m" d="M248 42V29"/></g>' +
      /* jambes : le genou qui tremble */
      '<g class="mje-man"><path d="M150 104v12M150 116l-15 6-2 19"/>' +
      '<path class="mje-knee" d="M150 116l15 6 2 19"/></g>' +
      /* bureau */
      '<path class="mje-desk" d="M84 112v29M216 112v29"/>' +
      '<path class="mje-desk top" d="M86 97H214l14 15H72z"/>' +
      '<g class="mje-sheet"><path class="p" d="M131 99h38l7 11h-52z"/>' +
      '<path d="M134 102.5h20M131 106.5h30"/></g>' +
      '<g class="mje-pen"><path d="M190 107l15-5"/></g>' +
      '<g clip-path="url(#mje-c)">' +
      /* pose 1 : la tete dans les mains */
      '<g class="mje-a"><g class="mje-shake"><g class="mje-man">' +
      '<path d="M150 66v40"/><circle cx="150" cy="50" r="16"/>' +
      '<path class="hair" d="M141 36l-4-8M147 34l-1-9M154 34l2-9M160 37l6-7"/>' +
      '<path d="M150 76L113 103L133 45M150 76L187 103L167 45"/></g>' +
      '<g class="mje-face"><circle cx="144" cy="49" r="2.5"/><circle cx="156" cy="49" r="2.5"/>' +
      '<path d="M142.4 58.5q1.900-3.200 3.800 0t3.800 0 3.800 0 3.800 0"/></g></g></g>' +
      '</g>' +
      /* pose 2 : le front sur la feuille */
      '<g class="mje-b"><g class="mje-man"><path d="M138 93L112 89L93 104M162 93L188 89L207 104"/>' +
      '<circle cx="150" cy="89" r="16"/>' +
      '<path class="hair" d="M141 75l-4-8M147 73l-1-9M154 73l2-9M160 76l6-7"/></g></g>' +
      '<path class="mje-hit" d="M119 80l-9-6M124 71l-5-9M181 80l9-6M176 71l5-9"/>' +
      /* ce qui se passe dans sa tete */
      '<g class="mje-head"><path class="mje-knot" d="M136 15c3-11 20-13 25-5s-9 14-16 9 4-15 14-11 9 14-2 14-17-6-11-13"/>' +
      drop(121, 26, 'd1') + drop(181, 24, 'd2') + drop(115, 42, 'd3') + '</g>' +
      '<text class="mje-bang" x="190" y="38">!</text>' +
      '</svg></div>';
  }

  /* La fenetre reste tant que « Compris » n'est pas touche : un clic a
     cote ou Echap ne la ferment pas. */
  function onKey(e) {
    if (e.key === 'Escape') e.preventDefault();
  }

  function close() {
    if (!overlay || closing) return;
    closing = true;
    document.removeEventListener('keydown', onKey);
    overlay.classList.remove('show');
    var ov = overlay;
    setTimeout(function () {
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (overlay === ov) overlay = null;
      closing = false;
    }, 350);
  }

  function show(list) {
    if (overlay || !list.length) return;
    var L = lang();
    var tx = TX[L];
    var body = list.map(function (n, i) {
      return sectionHtml(n, L, i === 0);
    }).join('');

    overlay = document.createElement('div');
    overlay.id = 'maj-ov';
    overlay.className = 'maj-ov';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'maj-title');
    var hero = list[0].hero === 'board' ? boardHero() :
      list[0].hero === 'tabs' ? tabsHero() :
      list[0].hero === 'notif' ? notifHero(L) :
      list[0].hero === 'exam' ? examHero(L) :
      list[0].hero === 'score' ? scoreHero() :
      list[0].hero === 'stress' ? stressHero(L) :
      list[0].hero === 'cartes' ? cartesHero(L) :
      list[0].hero === 'plage' ? plageHero(L) :
      list[0].hero === 'jour' ? jourHero(L) :
      '<div class="maj-ico">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 16V8M8.5 11.5L12 8l3.5 3.5"/>' +
      '</svg>' +
      '</div>';
    overlay.innerHTML =
      '<div class="maj-card' + (list[0].hero ? ' has-hero' : '') + '">' +
      hero +
      '<div class="maj-kicker">' + esc(tx.kicker) + '</div>' +
      '<h3 id="maj-title" class="maj-title">' + esc(tx.head) +
      ' · v' + esc(list[0].v) + '</h3>' +
      '<div class="maj-body">' + body + '</div>' +
      '<button type="button" class="primary maj-ok" id="maj-ok">' +
      esc(tx.ok) + '</button>' +
      '</div>';

    document.body.appendChild(overlay);

    var ok = overlay.querySelector('#maj-ok');
    /* vue seulement quand elle a ete lue : si la page se recharge avant
       (synchro du compte), elle revient au lancement suivant */
    ok.addEventListener('click', function () {
      if (seenOnClose) setSeen(seenOnClose);
      seenOnClose = null;
      close();
    });
    document.addEventListener('keydown', onKey);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (overlay) overlay.classList.add('show');
        try { ok.focus({ preventScroll: true }); } catch (e) {}
      });
    });
  }

  var seenOnClose = null;

  function canShow() {
    /* synchro du compte en cours : elle peut recharger la page */
    if (window.JustDoSyncPending) return false;
    /* mode minimal : rien par-dessus ; elle viendra au retour dans tout Just do */
    if (document.documentElement.classList.contains('mn-on')) return false;
    var app = document.getElementById('app');
    if (!app || app.classList.contains('hidden')) return false;
    var ls = document.getElementById('lang-screen');
    if (ls && !ls.classList.contains('hidden')) return false;
    if (document.querySelector('dialog[open]')) return false;
    if (document.getElementById('voeu-ov')) return false;
    if (document.getElementById('dp-ov')) return false;
    return true;
  }

  function pendingList(seen) {
    return NOTES.filter(function (n) {
      return cmp(n.v, seen) > 0;
    }).slice(0, MAX_SHOWN);
  }

  function waitThenShow(list, latest) {
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (canShow()) {
        clearInterval(timer);
        seenOnClose = latest;
        show(list);
      } else if (tries >= 40) {
        clearInterval(timer);
      }
    }, 1000);
  }

  function start() {
    if (!NOTES.length) return;
    var latest = NOTES[0].v;
    var seen = getSeen();

    /* Premier lancement : on note la version sans rien afficher. */
    if (seen === null && !hasLang()) {
      setSeen(latest);
      return;
    }
    /* Utilisateur existant qui n'a jamais vu cette fenetre. */
    if (seen === null) seen = BEFORE_POPUP;

    var list = pendingList(seen);
    if (!list.length) { maybeDiscord(); return; }
    waitThenShow(list, latest);
  }

  /* ---------- Rejoins-nous (Discord) ---------- */
  var K_DC = 'justdo-discord-seen';
  var DC = {
    fr: {
      kicker: 'Communauté', title: 'Tu n\'es pas seul à te discipliner',
      text: 'Rejoins la communauté Just do sur Discord : partage tes ' +
        'routines et tes plannings, et motive-toi avec les autres.',
      go: 'Rejoindre le Discord', later: 'Plus tard'
    },
    en: {
      kicker: 'Community', title: 'You are not alone in this',
      text: 'Join the Just do community on Discord: share your ' +
        'routines and schedules, and keep each other motivated.',
      go: 'Join the Discord', later: 'Later'
    }
  };

  function visitCount() {
    try {
      var v = JSON.parse(localStorage.getItem('justdo-visits') || 'null');
      return v && typeof v.count === 'number' ? v.count : 0;
    } catch (e) { return 0; }
  }

  function maybeDiscord() {
    /* Pas de lien Discord dans app.js : jamais de fenetre */
    if (!hasDiscord()) return;
    try { if (localStorage.getItem(K_DC)) return; } catch (e) { return; }
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      /* app.js compte les visites au demarrage : on attend l'app */
      if (canShow() && !overlay) {
        clearInterval(timer);
        if (visitCount() < 2) return;
        try { localStorage.setItem(K_DC, String(Date.now())); } catch (e) {}
        showDiscord();
      } else if (tries >= 20) {
        clearInterval(timer);
      }
    }, 1500);
  }

  function showDiscord() {
    if (overlay) return;
    var L = lang();
    var tx = DC[L];
    /* Uniquement ton lien (app.js), jamais celui de la version d'origine */
    var url = hasDiscord() ? window.justdoApp.discordUrl() : '';
    if (!url) return;
    overlay = document.createElement('div');
    overlay.id = 'maj-ov';
    overlay.className = 'maj-ov maj-dc';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'maj-title');
    overlay.innerHTML =
      '<div class="maj-card">' +
      '<div class="maj-ico">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M8 17c-2.5-.6-4-1.6-4-1.6.2-3.8 1.3-7 2.6-9.1C8 5.6 9.5 5 ' +
      '9.5 5l.5 1.2h4l.5-1.2s1.5.6 2.9 1.3c1.3 2.1 2.4 5.3 2.6 9.1 0 0-1.5 ' +
      '1-4 1.6l-1-1.8"/><path d="M9 16.2c1.9.6 4.1.6 6 0"/>' +
      '<circle cx="9.5" cy="12" r="1.2"/><circle cx="14.5" cy="12" r="1.2"/>' +
      '</svg></div>' +
      '<div class="maj-kicker">' + esc(tx.kicker) + '</div>' +
      '<h3 id="maj-title" class="maj-title">' + esc(tx.title) + '</h3>' +
      '<p class="maj-dc-text">' + esc(tx.text) + '</p>' +
      '<button type="button" class="primary maj-ok" id="maj-ok">' +
      esc(tx.go) + '</button>' +
      '<button type="button" class="ghost maj-later" id="maj-later">' +
      esc(tx.later) + '</button>' +
      '</div>';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
    var ok = overlay.querySelector('#maj-ok');
    ok.addEventListener('click', function () {
      window.open(url, '_blank', 'noopener');
      close();
    });
    overlay.querySelector('#maj-later').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (overlay) overlay.classList.add('show');
        try { ok.focus({ preventScroll: true }); } catch (e) {}
      });
    });
  }
  window.discordShow = showDiscord;

  /* Pour tester dans la console : majShow() */
  window.majShow = function () {
    show(NOTES.slice(0, MAX_SHOWN));
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

/* fin de maj.js */
