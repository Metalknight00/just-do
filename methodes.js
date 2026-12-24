/* Just do - methodes.js - v0.5.0 */
(function () {
  'use strict';

  const KM = 'justdo-meth-state';
  const mk = (ft, fb, et, eb) => ({ fr: [ft, fb], en: [et, eb] });
  const lg = () => (lang === 'en' ? 'en' : 'fr');

  const TX = {
    fr: {
      title: 'Méthodes de révision',
      tabM: 'Méthodes', tabR: 'Ressources',
      prin: 'Principe',
      why:
        'Ces méthodes reposent sur quatre idées : te tester ' +
        'plutôt que relire (récupération active), revoir à ' +
        'intervalles espacés (répétition espacée), alterner ' +
        'les sujets (pratique entrelacée) et expliquer avec ' +
        'tes mots (méthode Feynman).',
      ext:
        'Liens externes, ouverts dans un nouvel onglet. ' +
        "Just do n'est affilié à aucun de ces sites.",
      none: 'Pas encore de ressource pour cette matière.'
    },
    en: {
      title: 'Study methods',
      tabM: 'Methods', tabR: 'Resources',
      prin: 'Principle',
      why:
        'These methods rely on four ideas: test yourself ' +
        'instead of re-reading (active recall), review at ' +
        'spaced intervals (spaced repetition), mix topics ' +
        '(interleaving) and explain in your own words ' +
        '(Feynman method).',
      ext:
        'External links, opened in a new tab. ' +
        'Just do is not affiliated with any of these sites.',
      none: 'No resources for this subject yet.'
    }
  };

  /* ===== Méthodes par matière ===== */
  const METHODS = [
    {
      id: 'maths',
      name: { fr: 'Maths', en: 'Maths' },
      p: {
        fr: 'On apprend les maths en faisant des exercices, ' +
          'pas en relisant.',
        en: 'You learn maths by doing exercises, not by ' +
          're-reading.'
      },
      items: [
        mk('Cours à la feuille blanche',
          'Écris les définitions, théorèmes et propriétés de ' +
          'mémoire, puis les démonstrations classiques ' +
          '(limites, récurrence, intégrales, etc.).',
          'Blank-page review',
          'Write definitions, theorems and properties from ' +
          'memory, then the classic proofs (limits, induction, ' +
          'integrals, etc.).'),
        mk('Chercher avant de regarder la correction',
          'Cherche au moins 15-20 min sans aide. Si tu bloques, ' +
          'regarde seulement le premier indice, puis ' +
          'recommence seul. C\'est l\'effort de recherche qui ' +
          'fait progresser.',
          'Search before looking at the solution',
          'Try for at least 15-20 min without help. If you get ' +
          'stuck, look only at the first hint, then start ' +
          'again on your own. The effort of searching is what ' +
          'makes you improve.'),
        mk('Cahier d\'erreurs',
          'Pour chaque erreur, note l\'énoncé, ton erreur, la ' +
          'cause (calcul, cours, méthode) et la bonne méthode. ' +
          'Relis-le chaque semaine et refais les exos ratés ' +
          'à J+2 puis J+7.',
          'Error notebook',
          'For each mistake, write down the problem, your ' +
          'error, the cause (calculation, lesson, method) and ' +
          'the right method. Re-read it every week and redo ' +
          'the failed exercises at D+2 then D+7.'),
        mk('Fiches de méthodes',
          'Du type « face à ce type d\'exercice, je fais ça » ' +
          '(étudier une suite, un signe, un tableau de ' +
          'variations, etc.).',
          'Method sheets',
          'Of the type "facing this kind of exercise, I do ' +
          'this" (studying a sequence, a sign, a table of ' +
          'variations, etc.).'),
        mk('Mélanger les chapitres',
          'Alterne probas, suites et fonctions dans une même ' +
          'séance, car le jour du bac les exos ne sont pas ' +
          'classés par chapitre (interleaving).',
          'Mix the chapters',
          'Alternate probability, sequences and functions in ' +
          'the same session, because on exam day the ' +
          'exercises are not sorted by chapter (interleaving).'),
        mk('Sujets de bac chronométrés',
          'En conditions réelles, sans téléphone, avec la ' +
          'calculatrice autorisée.',
          'Timed exam papers',
          'In real conditions, without your phone, with the ' +
          'permitted calculator.'),
        mk('Automatismes',
          'Surtout pour les maths complémentaires : 10 min de ' +
          'calcul rapide par jour (pourcentages, dérivées, ' +
          'équations, calcul littéral).',
          'Quick-calculation routines',
          'Especially for complementary maths: 10 min of ' +
          'quick calculation a day (percentages, derivatives, ' +
          'equations, algebra).'),
        mk('Expliquer à l\'oral',
          'Explique une démonstration ou une méthode à voix ' +
          'haute pour vérifier que tu as compris.',
          'Explain out loud',
          'Explain a proof or a method out loud to check that ' +
          'you really understood it.')
      ]
    },
    {
      id: 'phys',
      name: { fr: 'Physique-chimie', en: 'Physics-chem' },
      p: {
        fr: 'Comprendre les lois, puis savoir les appliquer à des ' +
          'situations nouvelles, avec les bonnes unités.',
        en: 'Understand the laws, then apply them to new ' +
          'situations, with the right units.'
      },
      items: [
        mk('Formulaire à la feuille blanche',
          'Réécris de mémoire les formules du chapitre avec le ' +
          'nom et l\'unité de chaque grandeur (ex. : P = U × I, ' +
          'en W, V et A). Une formule sans ses unités ne sert à ' +
          'rien le jour de l\'épreuve.',
          'Formula sheet from memory',
          'Rewrite the chapter\'s formulas from memory, with the ' +
          'name and unit of every quantity (e.g. P = U × I, in ' +
          'W, V and A). A formula without its units is useless ' +
          'on exam day.'),
        mk('Rédaction type',
          [
            'Écris la relation avec les lettres avant de ' +
            'remplacer par les valeurs.',
            'Isole la grandeur cherchée, puis fais le calcul.',
            'Donne le résultat avec son unité et un nombre de ' +
            'chiffres significatifs cohérent avec les données.'
          ],
          'Standard write-up',
          [
            'Write the relation with letters before plugging in ' +
            'the values.',
            'Isolate the quantity you are looking for, then ' +
            'calculate.',
            'Give the result with its unit and a number of ' +
            'significant figures that matches the data.'
          ]),
        mk('Vérifier unités et ordres de grandeur',
          'Contrôle chaque résultat : une vitesse en kilogrammes ' +
          'ou une voiture à 3 000 m/s signalent une erreur. C\'est ' +
          'le réflexe qui évite les fautes bêtes.',
          'Check units and orders of magnitude',
          'Check every result: a speed in kilograms or a car at ' +
          '3,000 m/s means there is a mistake. This habit avoids ' +
          'silly errors.'),
        mk('Exercices sans la correction',
          'Refais d\'abord les exercices corrigés en classe sans ' +
          'regarder la correction, puis passe à des exercices ' +
          'nouveaux. Quand tu bloques, cherche ce qui manque : la ' +
          'loi, le schéma ou le calcul.',
          'Exercises without the answers',
          'First redo the exercises corrected in class without ' +
          'looking at the answers, then move on to new ones. When ' +
          'you get stuck, find what is missing: the law, the ' +
          'diagram or the calculation.'),
        mk('Schémas et tableaux',
          'Fais toujours un schéma (forces, circuit, montage) et, ' +
          'en chimie, un tableau d\'avancement. Beaucoup de points ' +
          'se gagnent là.',
          'Diagrams and tables',
          'Always draw a diagram (forces, circuit, set-up) and, ' +
          'in chemistry, a reaction progress table. Many points ' +
          'are won there.'),
        mk('Préparer l\'épreuve pratique',
          'Revois les montages, le matériel et les protocoles des ' +
          'TP : à quoi sert chaque étape, quelles mesures noter, ' +
          'comment estimer une incertitude.',
          'Prepare the practical exam',
          'Review the set-ups, equipment and lab protocols: what ' +
          'each step is for, which measurements to record, how to ' +
          'estimate an uncertainty.'),
        mk('Sujets de bac chronométrés',
          'Entraîne-toi sur des annales en temps limité, en ' +
          'commençant par les exercices que tu maîtrises le mieux.',
          'Timed exam papers',
          'Practise on past papers against the clock, starting ' +
          'with the exercises you master best.'),
        mk('Expliquer un phénomène',
          'Explique à voix haute, sans formule, pourquoi le ' +
          'phénomène se produit (pourquoi la tension baisse, ' +
          'pourquoi la réaction s\'arrête). Si tu n\'y arrives pas, ' +
          'retourne au cours.',
          'Explain a phenomenon',
          'Explain out loud, without formulas, why the phenomenon ' +
          'happens (why the voltage drops, why the reaction ' +
          'stops). If you cannot, go back to the lesson.')
      ]
    },
    {
      id: 'svt',
      name: { fr: 'SVT', en: 'Biology' },
      p: {
        fr: 'Connaître le cours avec précision, et savoir raisonner ' +
          'à partir de documents.',
        en: 'Know the lesson precisely, and reason from ' +
          'documents (life and earth sciences).'
      },
      items: [
        mk('Schémas-bilans de mémoire',
          'Redessine sans aide les schémas clés du chapitre (la ' +
          'méiose, le cycle du carbone, le réflexe myotatique…) ' +
          'avec toutes les légendes, puis compare avec le cours.',
          'Summary diagrams from memory',
          'Redraw the key diagrams of the chapter without help ' +
          '(meiosis, the carbon cycle, the stretch reflex…) with ' +
          'all the labels, then compare with the lesson.'),
        mk('Vocabulaire exact',
          'Fais des flashcards pour les mots précis (allèle, gène, ' +
          'mutation, phénotype…). En SVT, un mot approximatif ' +
          'coûte des points.',
          'Exact vocabulary',
          'Make flashcards for the precise terms (allele, gene, ' +
          'mutation, phenotype…). In biology, a vague word costs ' +
          'points.'),
        mk('Exploiter un document',
          [
            'Je vois : décris ce que montre le document, avec des ' +
            'valeurs chiffrées.',
            'Je sais : rappelle la connaissance du cours qui ' +
            'l\'explique.',
            'J\'en déduis : conclus en répondant au problème posé.'
          ],
          'Working with a document',
          [
            'I see: describe what the document shows, with ' +
            'figures.',
            'I know: recall the lesson knowledge that explains it.',
            'So: conclude by answering the question asked.'
          ]),
        mk('Question de synthèse',
          'Entraîne-toi à faire des plans : une introduction, des ' +
          'parties qui s\'enchaînent logiquement et un schéma-bilan ' +
          'à la fin. Fais des plans rapides sur beaucoup de sujets.',
          'Synthesis question',
          'Practise outlines: an introduction, parts that follow ' +
          'logically and a summary diagram at the end. Make quick ' +
          'outlines on many topics.'),
        mk('Relier les échelles',
          'Pour chaque notion, relie les niveaux : molécule → ' +
          'cellule → organe → organisme. Une carte mentale par ' +
          'chapitre aide à faire ces liens.',
          'Link the scales',
          'For each notion, connect the levels: molecule → cell → ' +
          'organ → organism. One mind map per chapter helps you ' +
          'make these links.'),
        mk('Préparer l\'épreuve pratique',
          'Revois les gestes de TP (microscope, préparations, ' +
          'logiciels) et entraîne-toi à proposer une démarche : ce ' +
          'que je teste, comment, et ce que j\'attends comme ' +
          'résultat.',
          'Prepare the practical exam',
          'Review lab skills (microscope, slides, software) and ' +
          'practise proposing a method: what I test, how, and ' +
          'what result I expect.'),
        mk('Révisions espacées',
          'Reviens sur chaque chapitre à J+1, J+7 puis J+30 avec ' +
          'des questions (Anki ou fiches question-réponse) plutôt ' +
          'que de relire.',
          'Spaced reviews',
          'Go back over each chapter at D+1, D+7 then D+30 with ' +
          'questions (Anki or question-answer cards) instead of ' +
          're-reading.'),
        mk('Raconter un mécanisme',
          'Explique à voix haute un mécanisme (la fécondation, la ' +
          'réponse immunitaire…) comme une histoire, étape par ' +
          'étape, sans regarder tes notes.',
          'Tell a mechanism',
          'Explain a mechanism out loud (fertilisation, the immune ' +
          'response…) like a story, step by step, without looking ' +
          'at your notes.')
      ]
    },
    {
      id: 'fran',
      name: { fr: 'Français', en: 'French' },
      p: {
        fr: 'Connaître tes œuvres et maîtriser les méthodes : ' +
          'commentaire, dissertation et oral.',
        en: 'Know your set works and master the methods: ' +
          'commentary, essay and oral exam.'
      },
      items: [
        mk('Fiches par œuvre',
          [
            'Auteur, contexte et mouvement littéraire.',
            'Résumé par parties ou par chapitres.',
            'Personnages, thèmes et enjeux principaux.',
            '3 à 5 citations courtes à connaître par cœur.'
          ],
          'Sheets for each work',
          [
            'Author, context and literary movement.',
            'Summary by part or by chapter.',
            'Main characters, themes and stakes.',
            '3 to 5 short quotes to know by heart.'
          ]),
        mk('Procédés et effets',
          'Apprends les figures de style en flashcards, avec ' +
          'l\'effet produit : « une métaphore » ne rapporte rien, ' +
          '« une métaphore qui montre… » si.',
          'Devices and their effects',
          'Learn figures of speech with flashcards, together with ' +
          'their effect: "a metaphor" earns nothing, "a metaphor ' +
          'that shows…" does.'),
        mk('Explication linéaire',
          [
            'Lis le texte à voix haute en soignant le ton et le ' +
            'rythme : la lecture compte dans la note.',
            'Suis le texte dans l\'ordre, mouvement par mouvement.',
            'Pour chaque procédé : citation, analyse, puis ' +
            'interprétation.',
            'Prépare la question de grammaire sur chaque texte de ' +
            'ta liste.'
          ],
          'Close reading (oral)',
          [
            'Read the text out loud with care for tone and rhythm: ' +
            'the reading counts in the mark.',
            'Follow the text in order, section by section.',
            'For each device: quote, analysis, then ' +
            'interpretation.',
            'Prepare the grammar question for every text on your ' +
            'list.'
          ]),
        mk('Commentaire',
          'Sur des textes inconnus, entraîne-toi à trouver deux ou ' +
          'trois axes de lecture, puis fais des plans détaillés ' +
          'avec citations. Rédige l\'introduction en entier.',
          'Commentary',
          'On unseen texts, practise finding two or three lines of ' +
          'interpretation, then make detailed outlines with ' +
          'quotes. Write the introduction in full.'),
        mk('Dissertation sur œuvre',
          'Prépare des arguments et des exemples précis tirés de ' +
          'l\'œuvre et de son parcours, rangés par grandes ' +
          'questions.',
          'Essay on a set work',
          'Prepare arguments and precise examples from the work ' +
          'and its study theme, sorted by big questions.'),
        mk('Lire crayon en main',
          'Note les passages forts, les pages et les citations ' +
          'pendant ta lecture. Avant l\'épreuve, relis ces passages ' +
          'clés plutôt que tout le livre.',
          'Read with a pen in hand',
          'Mark the strong passages, the pages and the quotes as ' +
          'you read. Before the exam, re-read those key passages ' +
          'rather than the whole book.'),
        mk('Langue et orthographe',
          '10 min par jour : accords, conjugaison, ponctuation. Le ' +
          'jour de l\'épreuve, garde 10 min à la fin pour relire ta ' +
          'copie.',
          'Language and spelling',
          '10 min a day: agreement, conjugation, punctuation. On ' +
          'exam day, keep 10 min at the end to proofread your ' +
          'paper.'),
        mk('S\'entraîner à l\'oral',
          'Présente une œuvre en 5 min sans notes, enregistre-toi ' +
          'et réécoute-toi : c\'est la meilleure préparation à ' +
          'l\'entretien.',
          'Practise the oral',
          'Present a work in 5 minutes without notes, record ' +
          'yourself and listen back: it is the best preparation ' +
          'for the interview.')
      ]
    },
    {
      id: 'philo',
      name: { fr: 'Philosophie', en: 'Philosophy' },
      p: {
        fr: 'On ne récite pas un cours : on construit une réflexion ' +
          'personnelle, appuyée sur des références.',
        en: 'You do not recite a lesson: you build your own ' +
          'reasoning, supported by references.'
      },
      items: [
        mk('Fiches par notion',
          [
            'La définition de la notion, et ce qu\'elle n\'est pas.',
            'Les grands problèmes qu\'elle pose, sous forme de ' +
            'questions.',
            '2 ou 3 auteurs, avec une idée et un exemple chacun.',
            'Les repères utiles (ex. : en fait / en droit, ' +
            'nécessaire / contingent).'
          ],
          'Sheets for each notion',
          [
            'The definition of the notion, and what it is not.',
            'The main problems it raises, written as questions.',
            '2 or 3 authors, with one idea and one example each.',
            'Useful distinctions (e.g. in fact / by right, ' +
            'necessary / contingent).'
          ]),
        mk('Analyser le sujet',
          'Définis chaque mot du sujet, cherche ce qu\'il ' +
          'présuppose et transforme-le en problème : pourquoi la ' +
          'question se pose-t-elle vraiment ?',
          'Analyse the topic',
          'Define each word of the topic, find what it takes for ' +
          'granted and turn it into a problem: why does the ' +
          'question really arise?'),
        mk('Plans de dissertation',
          'Sur beaucoup de sujets, écris la problématique et un ' +
          'plan détaillé (parties, arguments, exemples) sans tout ' +
          'rédiger. Rédige en entier l\'introduction et la ' +
          'conclusion.',
          'Essay outlines',
          'On many topics, write the central question and a ' +
          'detailed outline (parts, arguments, examples) without ' +
          'writing everything. Write the introduction and ' +
          'conclusion in full.'),
        mk('Explication de texte',
          [
            'Trouve la thèse du texte et le problème auquel il ' +
            'répond.',
            'Repère les étapes de l\'argumentation (connecteurs, ' +
            'changements de ton).',
            'Explique chaque phrase importante avec tes mots et un ' +
            'exemple, au lieu de la paraphraser.'
          ],
          'Text analysis',
          [
            'Find the thesis of the text and the problem it ' +
            'answers.',
            'Identify the steps of the argument (connectives, ' +
            'changes of tone).',
            'Explain each important sentence in your own words ' +
            'with an example, instead of paraphrasing it.'
          ]),
        mk('Banque d\'exemples',
          'Garde des exemples précis et variés (un fait ' +
          'd\'actualité, un film, une œuvre, une situation de tous ' +
          'les jours) et note à quelles notions ils servent.',
          'Bank of examples',
          'Keep precise and varied examples (a news story, a film, ' +
          'a work of art, an everyday situation) and note which ' +
          'notions they serve.'),
        mk('Citations utiles',
          'Apprends quelques citations courtes, mais surtout ce ' +
          'qu\'elles veulent dire et comment t\'en servir dans un ' +
          'argument. Une citation seule ne prouve rien.',
          'Useful quotes',
          'Learn a few short quotes, but above all what they mean ' +
          'and how to use them in an argument. A quote alone ' +
          'proves nothing.'),
        mk('Entraînement chronométré',
          'Fais souvent des plans en 1 h, et de temps en temps un ' +
          'devoir complet en 4 h. Le jour J, prends environ 1 h de ' +
          'brouillon avant de rédiger.',
          'Timed practice',
          'Often do 1-hour outlines, and from time to time a full ' +
          '4-hour paper. On exam day, spend about 1 hour on your ' +
          'draft before writing.'),
        mk('Débattre à l\'oral',
          'Discute un sujet avec quelqu\'un : défends une position, ' +
          'puis la position inverse. C\'est le meilleur ' +
          'entraînement à la nuance.',
          'Debate out loud',
          'Discuss a topic with someone: defend one position, then ' +
          'the opposite one. It is the best training for nuance.')
      ]
    },
    {
      id: 'lang',
      name: { fr: 'Langues', en: 'Languages' },
      p: {
        fr: 'Un peu chaque jour vaut mieux qu\'une grosse ' +
          'séance par semaine.',
        en: 'A little every day beats one big session a week.'
      },
      items: [
        mk('Vocabulaire en répétition espacée',
          'Utilise Anki ou Quizlet, toujours en phrases ' +
          'd\'exemple et pas en mots isolés. Classe-le par ' +
          'thème ou notion du programme.',
          'Vocabulary with spaced repetition',
          'Use Anki or Quizlet, always with example sentences ' +
          'and not isolated words. Sort it by theme or ' +
          'syllabus topic.'),
        mk('Écoute quotidienne',
          '15 min par jour : podcasts, YouTube, séries en VO ' +
          'avec sous-titres dans la langue cible. Fais aussi ' +
          'du shadowing (répéter en même temps que le ' +
          'locuteur).',
          'Daily listening',
          '15 min a day: podcasts, YouTube, series in the ' +
          'original version with subtitles in the target ' +
          'language. Also do shadowing (repeating at the same ' +
          'time as the speaker).'),
        mk('Expression écrite',
          [
            'Crée une banque de connecteurs et de phrases ' +
            'types (« On the one hand… », « This highlights… »).',
            'Rédige en temps limité, corrige-toi, puis réécris.',
            'Réutilise le vocabulaire récent.'
          ],
          'Written expression',
          [
            'Build a bank of connectors and model phrases ' +
            '("On the one hand...", "This highlights...").',
            'Write within a time limit, correct yourself, ' +
            'then rewrite.',
            'Reuse recent vocabulary.'
          ]),
        mk('Expression orale',
          'Enregistre-toi avec ton téléphone, réécoute-toi, ' +
          'repère les hésitations et les erreurs, puis ' +
          'recommence. Parle seul à voix haute, par exemple ' +
          'en décrivant un document.',
          'Spoken expression',
          'Record yourself on your phone, listen back, spot ' +
          'hesitations and mistakes, then try again. Talk out ' +
          'loud to yourself, for example by describing a ' +
          'document.'),
        mk('Cahier d\'erreurs de grammaire',
          'Note tes erreurs récurrentes (temps, prépositions, ' +
          'faux amis) et relis-les souvent.',
          'Grammar error notebook',
          'Write down your recurring mistakes (tenses, ' +
          'prepositions, false friends) and re-read them ' +
          'often.'),
        mk('Lecture quotidienne',
          'Un article court par jour, avec 5 mots nouveaux ' +
          'notés.',
          'Daily reading',
          'One short article a day, noting 5 new words.'),
        mk('Si tu es en LLCER',
          'Fais des fiches par œuvre et par document avec ' +
          'citations clés, contexte et lien avec les notions.',
          'If you take LLCER',
          'Make sheets for each work and document with key ' +
          'quotes, context and links to the syllabus themes.')
      ]
    },
    {
      id: 'hg',
      name: { fr: 'Histoire-Géo', en: 'History-Geo' },
      p: {
        fr: 'Savoir construire une argumentation avec des ' +
          'exemples précis (HGGSP).',
        en: 'Know how to build an argument with precise ' +
          'examples (HGGSP).'
      },
      items: [
        mk('Fiches structurées par chapitre',
          [
            'La problématique du chapitre.',
            'Les définitions clés.',
            'Les dates et acteurs importants.',
            '2 à 3 exemples précis par axe (c\'est ce qui ' +
            'fait la différence à la correction).'
          ],
          'Structured sheets for each chapter',
          [
            'The central question of the chapter.',
            'Key definitions.',
            'Important dates and actors.',
            '2 to 3 precise examples per section (this is ' +
            'what makes the difference when marking).'
          ]),
        mk('Feuille blanche',
          'Reconstitue de mémoire le plan du chapitre, la ' +
          'problématique et les exemples. Ajoute les schémas ' +
          'ou cartes quand c\'est possible.',
          'Blank page',
          'Rebuild from memory the chapter outline, the ' +
          'central question and the examples. Add diagrams or ' +
          'maps when possible.'),
        mk('Dissertation',
          [
            'Entraîne-toi à problématiser des sujets (une ' +
            'dizaine par chapitre).',
            'Fais des plans détaillés sans tout rédiger : ' +
            'c\'est rapide et très efficace.',
            'Rédige les introductions en entier.',
            'Fais une dissertation complète chronométrée ' +
            'environ toutes les 2 semaines.'
          ],
          'Essay writing',
          [
            'Practise turning topics into questions (about ten ' +
            'per chapter).',
            'Make detailed outlines without writing it all: ' +
            'it is quick and very effective.',
            'Write the introductions in full.',
            'Do a full timed essay about every 2 weeks.'
          ]),
        mk('Analyse de documents',
          'Applique toujours la même méthode : nature, ' +
          'contexte, idées, limites ou intérêt.',
          'Document analysis',
          'Always apply the same method: nature, context, ' +
          'ideas, limits or interest.'),
        mk('Cartes mentales',
          'Pour relier les notions entre elles.',
          'Mind maps',
          'To connect the notions with each other.'),
        mk('Expliquer à l\'oral',
          'Un chapitre en 5 minutes à quelqu\'un, ou à ' +
          'toi-même devant un miroir.',
          'Explain out loud',
          'A chapter in 5 minutes to someone, or to yourself ' +
          'in front of a mirror.'),
        mk('Actualité géopolitique',
          'Lis de temps en temps un article (Le Monde, Géo, ' +
          'Diploweb) pour enrichir tes exemples.',
          'Geopolitical news',
          'Read an article from time to time (Le Monde, Géo, ' +
          'Diploweb) to enrich your examples.')
      ]
    },
    {
      id: 'nsi',
      name: { fr: 'NSI', en: 'CS (NSI)' },
      p: {
        fr: 'On apprend à coder en codant, et sur papier aussi, ' +
          'car l\'épreuve écrite se fait sans ordinateur.',
        en: 'You learn to code by coding, and on paper too, ' +
          'because the written exam has no computer.'
      },
      items: [
        mk('Coder sans aide',
          'Refais les exercices vus en cours à partir de zéro, ' +
          'sans regarder la correction, puis compare.',
          'Code without help',
          'Redo the exercises from class from scratch, ' +
          'without looking at the solution, then compare.'),
        mk('Du code sur papier',
          'Boucles, fonctions, récursivité, tris, parcours ' +
          'd\'arbres, etc. pour t\'entraîner aux conditions ' +
          'du bac.',
          'Code on paper',
          'Loops, functions, recursion, sorting, tree ' +
          'traversal, etc. to train for exam conditions.'),
        mk('Tableau d\'exécution à la main',
          'Trace pas à pas les variables d\'un programme pour ' +
          'comprendre ce qu\'il fait réellement.',
          'Trace tables by hand',
          'Trace the variables of a program step by step to ' +
          'understand what it really does.'),
        mk('Fiche algorithmes',
          'Pour chaque algo du programme : principe, ' +
          'complexité, pseudo-code, cas d\'utilisation.',
          'Algorithm sheets',
          'For each algorithm in the syllabus: principle, ' +
          'complexity, pseudo-code, use cases.'),
        mk('Feuille blanche pour la théorie',
          'Réseaux, systèmes, SQL, binaire, architecture : ' +
          'sans le cours, écris ce que tu sais, puis corrige.',
          'Blank page for theory',
          'Networks, systems, SQL, binary, architecture: ' +
          'without the lesson, write what you know, then ' +
          'correct it.'),
        mk('Annales et épreuve pratique',
          'Refais chaque sujet plusieurs fois jusqu\'à pouvoir ' +
          'le coder de façon fluide.',
          'Past papers and practical exam',
          'Redo each paper several times until you can code ' +
          'it fluently.'),
        mk('Projet personnel',
          'Petit jeu, application, script : c\'est le meilleur ' +
          'moyen de progresser et d\'acquérir de l\'autonomie.',
          'Personal project',
          'A small game, app or script: the best way to ' +
          'improve and become independent.'),
        mk('Méthode du canard en plastique',
          'Explique ton code ligne par ligne à voix haute, et ' +
          'tu trouveras tes bugs tout seul.',
          'Rubber duck method',
          'Explain your code line by line out loud, and you ' +
          'will find your bugs by yourself.'),
        mk('Lire les messages d\'erreur',
          'Apprends à les lire au lieu de paniquer.',
          'Read error messages',
          'Learn to read them instead of panicking.')
      ]
    },
    {
      id: 'ses',
      name: { fr: 'SES', en: 'SES' },
      p: {
        fr: 'Maîtriser les mécanismes, les notions, les ' +
          'auteurs et les chiffres.',
        en: 'Master the mechanisms, notions, authors and ' +
          'figures (economics and social sciences).'
      },
      items: [
        mk('Fiches par notion',
          'Définition précise, mécanisme, exemple, limite.',
          'Sheets for each notion',
          'Precise definition, mechanism, example, limit.'),
        mk('Schémas de mécanismes',
          'Chaînes causales : sans le cours, redessine par ' +
          'exemple « chômage → baisse de consommation → ' +
          'baisse de la demande → … ».',
          'Mechanism diagrams',
          'Causal chains: without the lesson, redraw for ' +
          'example "unemployment → lower consumption → lower ' +
          'demand → ...".'),
        mk('Feuille blanche par chapitre',
          'Notions, mécanismes, auteurs, chiffres clés.',
          'Blank page for each chapter',
          'Notions, mechanisms, authors, key figures.'),
        mk('Banque d\'exemples et de chiffres',
          'Garde 2 à 3 données précises par chapitre (taux de ' +
          'chômage, inégalités, etc.). Savoir les lire et les ' +
          'calculer (coefficient multiplicateur, points de ' +
          'pourcentage, taux de variation) est indispensable.',
          'Bank of examples and figures',
          'Keep 2 to 3 precise data points per chapter ' +
          '(unemployment rate, inequality, etc.). Knowing how ' +
          'to read and calculate them (multiplier, percentage ' +
          'points, rate of change) is essential.'),
        mk('Dissertation',
          'Plan détaillé, problématique et introduction ' +
          'rédigée sur beaucoup de sujets, puis dissertations ' +
          'complètes chronométrées.',
          'Essay writing',
          'Detailed outline, central question and written ' +
          'introduction on many topics, then full timed ' +
          'essays.'),
        mk('EC3 : raisonnement sur dossier',
          'Exploite les documents sans te contenter de les ' +
          'paraphraser, et mobilise-les dans ton ' +
          'argumentation.',
          'EC3: reasoning from a document set',
          'Use the documents without just paraphrasing them, ' +
          'and bring them into your argument.'),
        mk('Expliquer à l\'oral (Feynman)',
          'Explique un mécanisme ou une notion, idéalement en ' +
          'l\'appliquant à un exemple d\'actualité.',
          'Explain out loud (Feynman)',
          'Explain a mechanism or a notion, ideally by ' +
          'applying it to a current-affairs example.'),
        mk('Flashcards',
          'Anki pour le vocabulaire, les auteurs et les ' +
          'notions.',
          'Flashcards',
          'Anki for vocabulary, authors and notions.')
      ]
    }
  ];

  /* ===== Ressources : [nom, adresse, description] ===== */
  const RESOURCES = [
    {
      id: 'maths',
      name: { fr: 'Maths', en: 'Maths' },
      links: {
        fr: [
          ['Galilée', 'https://galilee.ac/', ''],
          ['Khan Academy', 'https://fr.khanacademy.org',
            'Cours et exercices gratuits.'],
          ['APMEP', 'https://www.apmep.fr',
            'Annales de sujets de bac.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Khan Academy', 'https://www.khanacademy.org',
            'Free lessons and exercises.'],
          ["Paul's Online Math Notes",
            'https://tutorial.math.lamar.edu',
            'Free notes and practice problems.'],
          ['3Blue1Brown', 'https://www.3blue1brown.com',
            'Visual explanations of maths ideas.']
        ]
      }
    },
    {
      id: 'phys',
      name: { fr: 'Physique-chimie', en: 'Physics-chem' },
      links: {
        fr: [
          ['Labolycée', 'https://www.labolycee.org',
            'Annales du bac de physique-chimie.'],
          ['PhET', 'https://phet.colorado.edu/fr/',
            'Simulations interactives de physique et chimie.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['PhET', 'https://phet.colorado.edu',
            'Interactive physics and chemistry simulations.'],
          ['The Physics Classroom',
            'https://www.physicsclassroom.com',
            'Free physics tutorials and exercises.'],
          ['ChemLibreTexts', 'https://chem.libretexts.org',
            'Free chemistry textbooks.'],
          ['Khan Academy', 'https://www.khanacademy.org',
            'Free lessons and exercises.']
        ]
      }
    },
    {
      id: 'svt',
      name: { fr: 'SVT', en: 'Biology' },
      links: {
        fr: [
          ['Planet-Vie', 'https://planet-vie.ens.fr',
            'Ressources de biologie de l\'ENS.'],
          ['Planet-Terre', 'https://planet-terre.ens-lyon.fr',
            'Ressources de géologie de l\'ENS de Lyon.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Khan Academy', 'https://www.khanacademy.org/science/biology',
            'Free biology lessons and exercises.'],
          ['OpenStax Biology',
            'https://openstax.org/details/books/biology-2e',
            'A free, complete biology textbook.']
        ]
      }
    },
    {
      id: 'code',
      name: { fr: 'Code et cyber', en: 'Code and cyber' },
      links: {
        fr: [
          ['Coddy', 'https://coddy.tech/fr',
            'Apprendre à coder en pratiquant.'],
          ['France-IOI', 'https://www.france-ioi.org',
            'Algorithmique et programmation, par étapes.'],
          ['Root-Me', 'https://www.root-me.org',
            'Défis de cybersécurité.'],
          ['Python Tutor', 'https://pythontutor.com',
            'Visualise l\'exécution de ton code pas à pas.']
        ],
        en: [
          ['freeCodeCamp', 'https://www.freecodecamp.org',
            'Free coding courses and projects.'],
          ['CS50', 'https://cs50.harvard.edu/x',
            "Harvard's free intro to computer science."],
          ['TryHackMe', 'https://tryhackme.com',
            'Hands-on cybersecurity labs (free tier).'],
          ['Python Tutor', 'https://pythontutor.com',
            'Visualise code execution step by step.']
        ]
      }
    },
    {
      id: 'lang',
      name: { fr: 'Langues', en: 'Languages' },
      links: {
        fr: [
          ['Anki', 'https://apps.ankiweb.net',
            'Flashcards en répétition espacée.'],
          ['Quizlet', 'https://quizlet.com',
            'Cartes de vocabulaire et quiz.'],
          ['Tatoeba', 'https://tatoeba.org',
            'Des phrases d\'exemple dans de nombreuses langues.'],
          ['BBC Learning English',
            'https://www.bbc.co.uk/learningenglish',
            'Anglais : leçons, audio et vidéos.'],
          ['Duolingo', 'https://www.duolingo.com',
            'Pratique quotidienne, version gratuite.']
        ],
        en: [
          ['Anki', 'https://apps.ankiweb.net',
            'Spaced-repetition flashcards.'],
          ['Quizlet', 'https://quizlet.com',
            'Vocabulary cards and quizzes.'],
          ['Tatoeba', 'https://tatoeba.org',
            'Example sentences in many languages.'],
          ['BBC Learning English',
            'https://www.bbc.co.uk/learningenglish',
            'English lessons, audio and video.'],
          ['Duolingo', 'https://www.duolingo.com',
            'Daily practice, free version.']
        ]
      }
    },
    {
      id: 'lit',
      name: { fr: 'Littérature', en: 'Literature' },
      links: {
        fr: [
          ['Wikisource', 'https://fr.wikisource.org',
            'Textes littéraires du domaine public.'],
          ['Gallica', 'https://gallica.bnf.fr',
            'Bibliothèque numérique de la BnF.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Project Gutenberg', 'https://www.gutenberg.org',
            'Free ebooks from the public domain.'],
          ['Standard Ebooks', 'https://standardebooks.org',
            'Free, carefully formatted classic ebooks.'],
          ['Poetry Foundation',
            'https://www.poetryfoundation.org',
            'Poems and articles about poetry.'],
          ['SparkNotes', 'https://www.sparknotes.com',
            'Study guides and summaries.']
        ]
      }
    },
    {
      id: 'philo',
      name: { fr: 'Philosophie', en: 'Philosophy' },
      links: {
        fr: [
          ['Les Chemins de la philosophie',
            'https://www.radiofrance.fr/franceculture/podcasts/' +
            'les-chemins-de-la-philosophie',
            'Émission de France Culture, en podcast.'],
          ['Wikisource', 'https://fr.wikisource.org',
            'Textes des philosophes du domaine public.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Stanford Encyclopedia of Philosophy',
            'https://plato.stanford.edu',
            'Reliable articles on authors and ideas.'],
          ['Internet Encyclopedia of Philosophy',
            'https://iep.utm.edu',
            'Clear introductions to philosophers and topics.'],
          ['Project Gutenberg', 'https://www.gutenberg.org',
            'Free ebooks from the public domain.']
        ]
      }
    },
    {
      id: 'hg',
      name: { fr: 'Histoire-Géo', en: 'History-Geo' },
      links: {
        fr: [
          ['Géoconfluences',
            'https://geoconfluences.ens-lyon.fr',
            'Ressources de géographie de l\'ENS de Lyon.'],
          ['Diploweb', 'https://www.diploweb.com',
            'Géopolitique : articles de fond.'],
          ['Histoire par l\'image',
            'https://www.histoire-image.org',
            'Analyse de documents et d\'œuvres historiques.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Crash Course', 'https://www.youtube.com/@crashcourse',
            'Short videos on history and world affairs.'],
          ['Khan Academy', 'https://www.khanacademy.org',
            'Free history lessons.'],
          ['CFR Backgrounders',
            'https://www.cfr.org/backgrounders',
            'Explainers on world affairs.'],
          ['Our World in Data', 'https://ourworldindata.org',
            'Charts and data on global issues.']
        ]
      }
    },
    {
      id: 'ses',
      name: { fr: 'SES', en: 'SES' },
      links: {
        fr: [
          ['Insee', 'https://www.insee.fr',
            'Chiffres officiels : emploi, prix, revenus.'],
          ['Observatoire des inégalités',
            'https://www.inegalites.fr',
            'Données et analyses sur les inégalités.'],
          ['Melchior', 'https://www.melchior.fr',
            'Notions et définitions de SES.'],
          ['Lumni', 'https://www.lumni.fr',
            'Vidéos et cours gratuits, toutes matières.']
        ],
        en: [
          ['Khan Academy Economics',
            'https://www.khanacademy.org/economics-finance-domain',
            'Free economics lessons.'],
          ['Marginal Revolution University', 'https://mru.org',
            'Free economics videos.'],
          ['Our World in Data', 'https://ourworldindata.org',
            'Charts and data to find precise figures.']
        ]
      }
    }
  ];

  /* ===== État ===== */
  let ms = Object.assign(
    { tab: 'm', m: 'maths', r: 'maths' }, store.get(KM, {})
  );
  if (ms.tab !== 'm' && ms.tab !== 'r') ms.tab = 'm';
  const saveState = () => store.set(KM, ms);

  const host = u => {
    try { return new URL(u).hostname.replace(/^www\./, ''); }
    catch (e) { return u; }
  };

  /* ===== Rendu ===== */
  function itemHTML(it) {
    const [title, body] = it[lg()];
    const inner = Array.isArray(body)
      ? '<ul>' + body.map(b =>
          `<li>${escHTML(b)}</li>`).join('') + '</ul>'
      : `<p>${escHTML(body)}</p>`;
    return '<div class="mi">' +
      '<button type="button" class="mi-head" data-mi aria-expanded="false">' +
      `<span>${escHTML(title)}</span><i class="chev"></i>` +
      '</button><div class="mi-body"><div class="mi-in">' +
      `${inner}</div></div></div>`;
  }

  function linkHTML([name, url, desc]) {
    const d = desc
      ? `<span class="rl-d">${escHTML(desc)}</span>` : '';
    return `<a class="rl" href="${escHTML(url)}" ` +
      'target="_blank" rel="noopener noreferrer">' +
      '<span class="rl-t">' +
      `<span class="rl-n">${escHTML(name)}</span>${d}` +
      `<span class="rl-h">${escHTML(host(url))}</span>` +
      '</span><i class="rl-a"><svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<path d="M8 16L16 8M9 8h7v7"/></svg></i></a>';
  }

  function render() {
    const v = $('#meth-view');
    if (!v) return;
    const g = lg(), l = TX[g];
    const list = ms.tab === 'm' ? METHODS : RESOURCES;
    if (!list.some(x => x.id === ms[ms.tab])) {
      ms[ms.tab] = list[0].id;
    }
    const sub = list.find(x => x.id === ms[ms.tab]);

    const tabs = [['m', l.tabM], ['r', l.tabR]].map(([k, n]) =>
      `<button data-tab="${k}"` +
      `${k === ms.tab ? ' class="on"' : ''}>${n}</button>`
    ).join('');
    const chips = list.map(x =>
      `<button class="chip${x.id === sub.id ? ' on' : ''}" ` +
      `data-sub="${x.id}">${escHTML(x.name[g])}</button>`
    ).join('');

    let body;
    if (ms.tab === 'm') {
      body =
        '<div class="m-prin">' +
        `<div class="m-lab">${l.prin}</div>` +
        `<p>${escHTML(sub.p[g])}</p></div>` +
        `<div class="m-list">${sub.items.map(itemHTML).join('')}` +
        `</div><p class="m-note">${escHTML(l.why)}</p>`;
    } else {
      const links = sub.links[g] || [];
      body = links.length
        ? `<div class="m-list">${links.map(linkHTML).join('')}` +
          `</div><p class="m-note">${escHTML(l.ext)}</p>`
        : `<p class="m-note">${escHTML(l.none)}</p>`;
    }

    /* seule la partie qui change est refaite : les onglets et les
       matieres ne rejouent plus leur entree a chaque toucher */
    const w = v.querySelector('.meth-wrap');
    if (!w || w.dataset.k !== g) {
      v.innerHTML =
        `<div class="meth-wrap" data-k="${g}">` +
        `<div class="seg-group m-tabs">${tabs}</div>` +
        `<div class="chips m-chips">${chips}</div>` +
        `<div class="m-body">${body}</div></div>`;
      v.firstChild.dataset.tab0 = ms.tab;
      seeChip(v);
      return;
    }
    w.querySelectorAll('[data-tab]').forEach(b =>
      b.classList.toggle('on', b.dataset.tab === ms.tab));
    if (w.dataset.tab0 !== ms.tab) {
      w.dataset.tab0 = ms.tab;
      w.querySelector('.m-chips').innerHTML = chips;
    } else {
      w.querySelectorAll('[data-sub]').forEach(b =>
        b.classList.toggle('on', b.dataset.sub === sub.id));
    }
    w.querySelector('.m-body').innerHTML = body;
    seeChip(v);
  }

  /* telephone : la matiere choisie reste visible dans la rangee */
  function seeChip(v) {
    const row = v.querySelector('.m-chips');
    const on = row && row.querySelector('.chip.on');
    if (on && row.scrollWidth > row.clientWidth) {
      row.scrollLeft += on.getBoundingClientRect().left -
        row.getBoundingClientRect().left -
        (row.clientWidth - on.offsetWidth) / 2;
    }
  }

  /* ===== Tiroirs =====
     La page est calculee une seule fois ; ensuite les cartes du dessous
     glissent (transform) et la carte se decouvre. Avant, la hauteur etait
     recalculee a chaque image. */
  const calm = () =>
    document.documentElement.classList.contains('perf-mode') ||
    !!(window.matchMedia &&
      matchMedia('(prefers-reduced-motion: reduce)').matches);
  let run = null;

  function drawer(card) {
    if (run) run();
    const open = !card.classList.contains('open');
    const head = card.querySelector('.mi-head');
    head.setAttribute('aria-expanded', open);
    if (calm() || !card.animate) {
      card.classList.toggle('open', open);
      return;
    }
    const h0 = card.offsetHeight;
    if (open) card.classList.add('open');
    else card.classList.add('closing');
    const inner = card.querySelector('.mi-body');
    const d = open ? card.offsetHeight - h0 : inner.offsetHeight;
    const wrap = card.closest('.meth-wrap');
    const view = window.innerHeight + d;
    const below = [];
    const add = e => {
      for (; e; e = e.nextElementSibling) {
        if (e.getBoundingClientRect().top < view) below.push(e);
      }
    };
    add(card.nextElementSibling);
    add(card.parentElement.nextElementSibling);
    /* en bas de page, fermer remonte aussi la page : prevu ici, sinon elle
       sautait a la derniere image */
    const doc = document.documentElement;
    const lift = open ? 0 : Math.max(0,
      window.scrollY - Math.max(0, doc.scrollHeight - d - window.innerHeight));

    const o = { duration: open ? 300 : 240,
      easing: 'cubic-bezier(.22,.9,.24,1)', fill: 'both' };
    const cut = n => `inset(0 0 ${n}px 0 round 18px)`;
    const y = n => `translate3d(0,${n}px,0)`;
    const go = (e, a, b) => e.animate(
      open ? [a, b] : [b, a], o);
    const list = below.map(e =>
      go(e, { transform: y(-d) }, { transform: y(0) }));
    list.push(go(card, { clipPath: cut(d) }, { clipPath: cut(0) }));
    list.push(go(inner, { opacity: 0 }, { opacity: 1 }));
    if (lift) {
      list.push(wrap.animate([{ transform: y(0) }, { transform: y(lift) }], o));
    }
    run = () => {
      run = null;
      if (!open) card.classList.remove('open', 'closing');
      list.forEach(a => a.cancel());
    };
    const mine = run;
    list[list.length - 1].onfinish = () => { if (run === mine) mine(); };
  }

  /* ===== Événements ===== */
  function ensureView() {
    let v = $('#meth-view');
    if (!v) {
      v = document.createElement('section');
      v.id = 'meth-view';
      v.className = 'hidden';
      const p = $('#pomo-view');
      if (p && p.parentNode) {
        p.parentNode.insertBefore(v, p.nextSibling);
      } else {
        document.body.appendChild(v);
      }
    }
    return v;
  }

  const view = ensureView();
  view.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]');
    if (e.target.closest('[data-tab],[data-sub]') && run) run();
    if (tab) {
      if (ms.tab === tab.dataset.tab) return;
      ms.tab = tab.dataset.tab;
      saveState();
      render();
      return;
    }
    const sb = e.target.closest('[data-sub]');
    if (sb) {
      if (ms[ms.tab] === sb.dataset.sub) return;
      ms[ms.tab] = sb.dataset.sub;
      saveState();
      render();
      return;
    }
    const h = e.target.closest('[data-mi]');
    if (h) drawer(h.parentElement);
  });

  /* ===== Enregistrement auprès d'app.js ===== */
  window.EXTRA_VIEWS = window.EXTRA_VIEWS || {};
  window.EXTRA_VIEWS.meth = {
    el: '#meth-view',
    title: () => TX[lg()].title,
    show: render
  };
})();