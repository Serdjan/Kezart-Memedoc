# Guide d'utilisation de Mémédoc

Mémédoc est un **pense-bête** pour ne pas oublier tes prises. Tu notes ce que tu prends ; elle te rappelle, d'après les réglages que tu as saisis depuis ton ordonnance, la prochaine prise prévue, combien tu en as pris aujourd'hui (le détail d'aujourd'hui et d'hier se déplie sur la carte), et si tu approches du plafond que tu as réglé pour une substance présente dans plusieurs médicaments (le paracétamol, par exemple).

> Mémédoc n'est pas un dispositif médical et ne donne aucun conseil de dose. Elle applique les valeurs que tu saisis à partir de ton ordonnance et, à défaut, un repère public (ANSM) qui reste une recommandation. En cas de douleur non soulagée ou de doute, appelle ton médecin ou le 15.

**Elle n'est pas infaillible.** Une erreur reste possible : ton ordonnance fait foi. Les rappels n'arrivent que si les notifications sont autorisées et ton téléphone allumé, chargé et connecté ; le mode silencieux, « Ne pas déranger » ou l'économie d'énergie peuvent les retarder ou les bloquer. Tes données ne sont que sur ton téléphone : sans sauvegarde, le perdre ou désinstaller l'app efface tout. Tu restes responsable de tes prises. Le détail est dans **Réglages → Ce qu’est Mémédoc, et ses limites**.

## 1. Installer l'app

Mémédoc est une web app : elle s'installe depuis le navigateur, sans passer par un store. Elle ne fonctionne **qu'installée** : la page d'accueil mène au bouton **Installer Mémédoc sur mon téléphone**, qui montre les étapes et ne va pas plus loin tant que l'app n'est pas installée. Sur un ordinateur, l'écran montre un QR code : vise-le avec l'appareil photo du téléphone, ou ouvre l'adresse affichée.

**Sur iPhone** (iOS 16.4 ou plus récent)
1. Ouvre l'adresse de Mémédoc dans **Safari**.
2. Appuie sur **Partager** (le carré avec une flèche vers le haut).
3. Choisis **Sur l'écran d'accueil**, puis **Ajouter**.
4. Ouvre Mémédoc depuis la nouvelle icône.

**Sur Android**
1. Ouvre l'adresse de Mémédoc dans **Chrome**.
2. Appuie sur **Installer** quand Chrome le propose, ou sur les trois points puis **Installer l'application**.

### Au premier lancement

Mémé se présente, puis demande d'**activer les notifications** : c'est obligatoire, car les rappels sont son travail. En cas de refus, elle explique comment les rouvrir dans les réglages du téléphone. Elle te demande ensuite pour qui tu notes (tes propres prises, celles d'un proche, ou les deux), ce qu'elle doit te rappeler (médicaments, cycle, gestes du quotidien), comment t'appeler, ton âge (par tranche : c'est la seule réponse obligatoire), tutoiement ou vouvoiement (ou un ton sobre, sans Mémé), et le mot que tu emploies (médicaments, médocs, pilules, cachets). Ces choix ne changent que les phrases, jamais un calcul, et restent sur ton téléphone. Tu peux les modifier dans **Réglages → Mémé**.

Avant 18 ans, les médicaments sont ajoutés par un parent, depuis son téléphone : un QR code relie les deux téléphones, et le parent peut demander à être prévenu quand c'est fait.

Enfin, trois cartes à accepter une à une : Mémédoc est un pense-bête et pas un médecin, elle n'est pas infaillible, et tes données restent sur ton téléphone. Une case à cocher, et c'est parti.

Sur l'écran du jour, la carte **Ta mise en route** montre ce qui reste à régler (ajouter un médicament, faire une première sauvegarde) avec un anneau qui se remplit. Elle se range d'un appui et revient par **Réglages → Affichage**.

## 2. Ajouter tes médicaments

Onglet **Mes rappels**, sous-onglet **Médicaments**, puis **Ajouter un médicament**. Trois façons de gagner du temps :

- **Chercher par nom** : tape « lamal » dans « Nom du médicament » et choisis « LAMALINE, gélule ». Le nom, la forme et les substances actives se remplissent depuis la base publique des médicaments, embarquée dans l'app (la recherche ne quitte pas ton téléphone).
- **Scanner la boîte** : la caméra s'ouvre dans l'app ; vise le petit carré noir et blanc (ou le code-barres) jusqu'au bip, et le médicament est reconnu exactement. Si l'image est floue, « Changer d'objectif ».
- **Lire ton ordonnance** : sur ton téléphone, ou avec l'IA de ton choix ; voir plus bas.

Dans tous les cas, **l'intervalle minimum et le maximum par jour viennent de ton ordonnance** : c'est toi qui les saisis ou les confirmes. Mémédoc ne propose jamais de valeur.

| Champ | Exemple | Rôle |
|---|---|---|
| Dose par prise | « 1 gélule », « 1 ampoule sur un sucre » | Rappel affiché sur la carte |
| Intervalle minimum (heures) | 6 | Temps minimum entre deux prises. 0 = pas d'intervalle |
| Maximum par jour | 3 | Nombre maximum de prises dans une journée, de minuit à minuit, ou à partir de l'heure choisie dans Réglages, Début de la journée. 0 = pas de maximum |
| Substances actives | Paracétamol 300 mg | Additionnées sur tous tes médicaments |
| Consignes | « Pendant un repas » | Affichées sur la carte |
| Fin du traitement | 27/12 | Le médicament disparaît de l'écran principal après cette date |
| Statut | Actif / En pause / Terminé | Un médicament en pause n'envoie plus de rappel |

### Lire ton ordonnance

Dans **Ajouter un médicament**, touche **J'ai une ordonnance**. Deux façons de la lire :

**Sans IA, sur le téléphone** (proposée en premier) : choisis une photo ou un PDF de ton ordonnance. Mémédoc la lit sur ton téléphone : rien n'en sort. Une ordonnance écrite à la main se lit mal ; passe alors par ton IA, ou ajoute tes médicaments à la main.

**Avec ton IA** :
1. Touche **Copier le texte pour l'IA**.
2. Ouvre l'IA de ton choix (ChatGPT, Claude, Gemini, Mistral…), colle le texte et joins une photo de ton ordonnance. La version gratuite suffit.
3. L'IA te donne un code qui commence par `MEMEDOC1-` : copie-le et colle-le dans le champ prévu. Mémédoc ouvre aussitôt un écran de vérification (sinon, touche **Importer le code**). Ce n'est pas un lien : n'appuie pas dessus dans l'IA, copie-le.

La photo part chez l'IA que tu choisis, dans ton propre compte : Mémédoc ne la reçoit pas, et tu peux supprimer la conversation ensuite.

Dans les deux cas, un écran de vérification montre ce qui a été lu : compare chaque ligne avec ton ordonnance, complète ce qui manque, coche « J'ai vérifié » et enregistre.

### Ajouter un autre rappel

Pour tout ce qui n'est pas un comprimé (une piqûre, un soin, un produit à appliquer sur les cheveux…), va dans **Mes rappels**, sous-onglet **Au quotidien**, puis **Ajouter un rappel**. Tu écris ce que c'est, des détails si tu veux, et tu choisis le rythme :

- **Après la dernière fois** : toutes les 8 h, tous les 2 jours… Le rappel part ce temps-là après le dernier « C'est fait ».
- **À heures fixes** : chaque jour à 08:00 et 20:00, par exemple. Tu choisis une heure dans le sélecteur du téléphone et tu appuies sur **Ajouter** ; chaque heure devient une pastille, et sa croix la retire. C'est le même choix pour un médicament.
- **Jamais** : tu notes seulement, sans notification.

Sur l'écran Aujourd'hui, la carte du rappel affiche le prochain rappel ; tu appuies sur **C'est fait** quand c'est fait. Mémédoc ne calcule rien d'autre pour ces rappels : ni maximum, ni substance, et rien ne t'empêche de noter plus tôt. Pour un soin prescrit, reprends le rythme de l'ordonnance.

### Les idées de rappels du quotidien

Dans le sous-onglet **Au quotidien**, tes rappels sont en haut, chacun avec **Modifier**. En dessous, séparées par un trait, des **idées à ajouter** viennent de pages publiques (Santé publique France, sante.fr) : boire un verre d'eau, bouger 30 minutes, te lever et marcher un peu, aérer, penser aux fruits et légumes. Une idée remplit le formulaire d'un rappel : tu changes ce que tu veux, puis tu enregistres. Le formulaire montre **Pourquoi ce rappel**, avec le lien vers la page. Ce sont des repères : si ton médecin t'a donné une autre consigne, c'est elle qui compte. Une idée ajoutée quitte cette liste et se retrouve dans tes rappels, en haut.

Le bouton **Conseils de Mémé** ouvre des gestes simples pour te soulager sans médicament (mal de dos, entorse, rhume, mal de gorge, fortes chaleurs), avec quand consulter. Ils ne remplacent jamais ton médecin.

## 3. Noter une prise

L'écran **Aujourd'hui** montre une carte par médicament, la plus urgente en haut.

- **Possible selon les réglages** (vert) : l'intervalle et les maximums que tu as saisis sont respectés. Si tu prends ton médicament, appuie sur **J'ai pris maintenant**.
- **Selon les réglages : à partir de 14:00** (orange) : la grande heure indique la prochaine prise prévue par tes réglages, et pourquoi (intervalle, maximum ou plafond d'une substance).
- **Maximum atteint** ou **Plafond atteint** (rouge).

Tu as oublié de noter une prise ? **Autre heure**, choisis le jour (**Aujourd'hui**, **Hier** ou **Autre jour** si tu n'avais pas ton téléphone), puis l'heure réelle. Si l'heure n'est pas encore passée aujourd'hui, l'app te le dit et te propose la même heure hier.

Tu te couches après minuit ? Dans **Réglages**, **Début de la journée**, choisis l'heure de ton réveil : le compte du jour repartira à zéro à cette heure-là, et pas à minuit.

Si une prise ne respecte pas tes réglages (trop tôt, maximum dépassé, plafond dépassé), Mémédoc l'explique et demande une **double confirmation**. C'est utile si tu l'as déjà avalée : il vaut mieux la noter pour que les calculs suivants restent justes. Elle est alors marquée « notée hors réglages » dans le calendrier des prises.

Une erreur ? Le bouton **Annuler** reste affiché 10 secondes. Ensuite, dans le **Calendrier**, **Changer l'heure** corrige l'heure d'une prise, et **Supprimer** la retire.

## 4. Les notifications

Les notifications sont activées au premier lancement. Mémédoc te prévient quand une prise redevient possible selon tes réglages.

Pour chaque médicament, choisis dans sa fiche :
- **Quand une prise redevient possible** (par défaut) ;
- **À heure fixe** (par exemple 08:00, 20:00) ;
- **Jamais**.

À heure fixe, coche **Avec des jours d'arrêt** pour une plaquette de pilule ou un traitement qui s'interrompt : tu indiques les jours de prise puis les jours d'arrêt, comme sur la notice (21 puis 7, par exemple). Les jours se comptent depuis le premier jour choisi dans le calendrier du traitement ; pas de rappel les jours d'arrêt, et la carte du jour dit où en est la plaquette.

Dans les réglages :
- **Comment Mémé te parle, et les notifications** : Tutoiement (« Coucou, c'est Mémé ! D'après tes réglages, une nouvelle prise est possible si tu en as besoin »), Vouvoiement, ou Sobre (sans Mémé). Le choix vaut pour toute l'interface.
- **Je note les prises** : pour moi, ou pour un proche (avec son prénom). Pour un proche, les phrases parlent de lui ou d'elle : « D'après les réglages, la prochaine prise de Jeanne est possible ».
- **Heures de silence** : pas de notification la nuit (22:00 à 07:00 par défaut) ; un rappel qui tomberait pendant le silence arrive à la fin.
- **Relance** : un second rappel si rien n'a été noté après un délai.

Sur Android, la notification propose **J'ai pris** et **Plus tard (30 min)**. Sur iPhone, ces boutons n'existent pas : un appui ouvre l'app.

## 5. Plafonds par substance

Une même substance est souvent présente dans plusieurs médicaments. Mémédoc additionne chaque substance sur tous tes médicaments, sur 24 heures glissantes.

Sans plafond saisi, Mémédoc utilise pour le paracétamol le **repère courant de l'ANSM** : 3 000 mg sur 24 h au maximum sans ordonnance, pour un adulte de plus de 50 kg. C'est une recommandation, pas une obligation. **Ton ordonnance passe avant tout** : si elle prévoit plus, Mémédoc te demande une seule fois si on l'a bien lue, puis c'est elle qui compte. Sans ordonnance, une prise au-delà du repère te demande de cocher que tu dois d'abord en parler à ton médecin, puis **Prendre quand même** la note. Les autres substances n'ont pas de plafond tant que tu n'en fixes pas.

## 6. Calendrier et export

Onglet **Calendrier** : un point marque chaque jour où une prise est notée ; touche un jour pour ne voir que ses prises. En dessous, tes prises jour par jour, filtrables par médicament, avec qui les a notées.

- **Exporter, Tableau** : un fichier CSV que tu peux ouvrir dans Excel, Numbers ou Google Sheets, ou enregistrer dans Fichiers, iCloud Drive ou Google Drive depuis la feuille de partage du téléphone.
- **Exporter, PDF pour le médecin** : un fichier PDF fait sur le téléphone, à envoyer ou à garder depuis la feuille de partage, pour l'apporter à ton médecin.

Si tu suis tes cycles, les jours de règles sont aussi marqués sur ce calendrier. Le suivi lui-même est dans **Mes rappels**, sous-onglet **Cycles** : touche un jour pour noter tes règles, le flux, un symptôme ou une note. Après deux cycles, Mémédoc montre une fourchette pour les prochaines règles, du plus court au plus long de tes derniers cycles. Un cycle inhabituel (maladie, voyage, arrêt de pilule) se coche sur son premier jour et n'entre pas dans la fourchette. **Me prévenir la veille** envoie une notification qui ne parle pas de règles, même sur l'écran verrouillé. Les cycles ne sont pas partagés avec un proche, sauf si vous cochez tous les deux **Partager aussi le suivi des cycles** dans les réglages.

## 7. Sauvegarde et changement de téléphone

Tes données ne sont **que sur ton téléphone**. Fais une sauvegarde de temps en temps (Mémé te le rappelle si la dernière date de plus d'une semaine) : **Réglages → Sauvegarde**, choisis un mot de passe, puis **Enregistrer une sauvegarde**. Le fichier `.memedoc` est chiffré : sans le mot de passe, personne ne peut le lire, pas même nous.

Sur un nouveau téléphone, **Restaurer une sauvegarde** avec le même mot de passe. Les prises déjà présentes ne sont jamais dupliquées.

## 8. Partager le suivi avec un proche

Un proche peut voir tes prises et en noter pour toi, depuis son propre téléphone.

1. Les deux téléphones ont Mémédoc ouvert.
2. Sur ton téléphone : **Réglages → Un proche suit mes rappels → Inviter un proche**. Un QR code s'affiche, avec un code à taper.
3. Sur le téléphone du proche, dans la même rubrique : **Scanner le QR code**, ou **Taper le code**.
4. Chacun coche **ce qu'il envoie** : rien de coché, on reçoit seulement. Les cycles ne partent que si vous cochez tous les deux **Partager aussi le suivi des cycles**.

Ensuite, dès que vos deux apps sont ouvertes en même temps, elles se mettent à jour toutes seules, directement entre les deux téléphones. Chaque prise garde le prénom de la personne qui l'a notée. Rien n'est gardé sur un serveur.

## 9. Où sont tes données, et comment tout remettre à zéro

Tout est gardé sur ton téléphone, dans l'app. Rien n'est envoyé ni enregistré ailleurs.

> **Attention :** si tu désinstalles l'app, ou si tu effaces les données de Safari ou de Chrome, tout est effacé, sans retour possible. Fais une sauvegarde avant (section 7).

**Réglages → Mes données → Remettre à zéro** efface définitivement médicaments, prises, réglages et proches de ce téléphone, ainsi que les rappels en attente sur le serveur de notifications. L'app redémarre comme au premier jour.

**Réglages → Confidentialité et mentions légales** récapitule tout cela et dit qui publie l'app.
