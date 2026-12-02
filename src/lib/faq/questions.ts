import type { QuestionCherchable } from "./recherche";
import { dictionnaire } from "../i18n/fr";
import { PERSO_PAR_DEFAUT } from "../personnalisation";
import { NOM_SYNCHRO } from "../sync/invitation";

/** Les rubriques de la FAQ, dans l'ordre d'affichage. */
export const RUBRIQUES = [
  { id: "decouvrir", titre: "Découvrir Mémédoc" },
  { id: "installer", titre: "Installer l’app" },
  { id: "notifications", titre: "Rappels et notifications" },
  { id: "medicaments", titre: "Ajouter mes médicaments" },
  { id: "prises", titre: "Noter mes prises" },
  { id: "reperes", titre: "Plafonds et repères officiels" },
  { id: "autres-rappels", titre: "Quotidien, soins et autres rappels" },
  { id: "proche", titre: "Suivre un proche" },
  { id: "donnees", titre: "Données et sauvegarde" },
  { id: "urgence", titre: "Urgences et limites" },
] as const;

export type IdRubrique = (typeof RUBRIQUES)[number]["id"];

/** Un passage d'une réponse qui devient un lien. */
export interface Lien {
  texte: string;
  href: string;
}

export interface Question extends QuestionCherchable {
  rubrique: IdRubrique;
  liens?: Lien[];
}

const ANTIPOISON: Lien = { texte: "centres-antipoison.net", href: "https://centres-antipoison.net" };
const CONFIDENTIALITE: Lien = { texte: "page Confidentialité", href: "/confidentialite" };
/** Les limites, et l'adresse de contact des mentions légales : la même page publique, deux pages dans l'app. */
const LIMITES: Lien = { texte: "page Mentions légales et limites", href: "/mentions-legales#limites" };
const MENTIONS: Lien = { texte: "page Mentions légales et limites", href: "/mentions-legales" };

/**
 * Les questions fréquentes, en vouvoiement (pages publiques). La première phrase de chaque
 * réponse répond seule : moteurs de recherche et assistants la citent telle quelle.
 *
 * Garde-fou : aucune réponse ne dit quoi prendre, combien ni quand. Une question de santé
 * renvoie à l'ordonnance, à la notice, au pharmacien, au médecin, ou au 15.
 */
export const QUESTIONS: Question[] = [
  // Découvrir
  {
    id: "c-est-quoi",
    rubrique: "decouvrir",
    q: "Qu’est-ce que Mémédoc ?",
    r: [
      "Mémédoc est un pense-bête pour ne rien oublier : vos médicaments, vos gestes du quotidien (boire de l’eau, bouger), vos soins (une piqûre, un shampoing), votre cycle, et ceux de vos proches, avec un calendrier qui rassemble tout. Pour les médicaments, vous notez ce que vous prenez, et elle vous rappelle ce que disent les réglages recopiés depuis votre ordonnance.",
      "Pour chaque médicament, elle affiche l’heure de la prochaine prise prévue par vos réglages, le nombre de prises de la journée, avec le détail d’aujourd’hui et d’hier, et le total d’une substance présente dans plusieurs médicaments, comme le paracétamol.",
      "Mémé vous accompagne dans l’app et dans les notifications. Vous pouvez aussi choisir un ton sobre, sans Mémé.",
    ],
    mots: ["presentation", "but", "sert"],
  },
  {
    id: "gratuite",
    rubrique: "decouvrir",
    q: "Mémédoc est-elle gratuite ?",
    r: [
      "Oui, Mémédoc est gratuite, sans publicité et sans abonnement, et elle le restera.",
      "C’est un logiciel libre, publié sous licence AGPL-3.0 : son code peut être lu, vérifié et amélioré. Aucune fonction n’est réservée à une version payante, il n’y en a pas.",
    ],
  },
  {
    id: "compte",
    rubrique: "decouvrir",
    q: "Faut-il créer un compte ?",
    r: [
      "Non, Mémédoc fonctionne sans compte, sans adresse e-mail et sans mot de passe.",
      "Tout ce que vous saisissez reste sur votre téléphone, et sur ceux que vous reliez, s’il y en a. Il n’y a donc rien à créer, et aucun identifiant à oublier.",
    ],
    mots: ["inscription", "identifiant", "email", "connexion"],
  },
  {
    id: "pour-qui",
    rubrique: "decouvrir",
    q: "À qui sert Mémédoc ?",
    r: [
      "Mémédoc sert à toute personne qui suit un traitement et veut savoir, sans calculer de tête, à quelle heure elle a pris quoi.",
      "Elle est née après une opération, pour gérer plusieurs antidouleurs aux règles différentes. Elle sert aussi pour un traitement de quelques jours, un traitement au long cours, ou pour les prises d’un proche que vous aidez.",
    ],
    mots: ["operation", "convalescence", "hopital", "senior", "personne agee"],
  },
  {
    id: "dispositif-medical",
    rubrique: "decouvrir",
    q: "Mémédoc est-elle un dispositif médical ?",
    r: [
      "Non, Mémédoc est un pense-bête : elle n’établit aucun diagnostic et ne propose aucun traitement ni aucune dose.",
      "Elle applique les valeurs que vous recopiez depuis votre ordonnance. Votre ordonnance, votre médecin et votre pharmacien font foi, pas l’app.",
    ],
    mots: ["medical", "certifie", "ce"],
  },
  {
    id: "dose-conseillee",
    rubrique: "decouvrir",
    q: "Mémédoc me dit-elle quelle dose prendre ?",
    r: [
      "Non, jamais : Mémédoc ne choisit ni la dose, ni l’intervalle entre deux prises, ni le maximum de prises par jour.",
      "Ces trois valeurs viennent de votre ordonnance, et c’est vous qui les saisissez ou les confirmez. Deux repères s’affichent seulement comme des recommandations : pour le paracétamol sans plafond saisi, celui de l’ANSM ; et quand l’ordonnance n’écrit pas d’intervalle, celui de la notice officielle ou 24 heures divisées par le nombre de prises par jour, que vous reprenez vous-même si votre pharmacien le confirme.",
      dictionnaire({ ...PERSO_PAR_DEFAUT, vous: true }).avertissementPermanent,
    ],
    mots: ["posologie", "combien", "conseil"],
  },
  {
    id: "langues",
    rubrique: "decouvrir",
    q: "Mémédoc existe-t-elle dans d’autres langues ?",
    r: [
      "Mémédoc est en français pour l’instant ; d’autres langues sont prévues dans le code, mais pas encore traduites.",
      "La base de médicaments embarquée est celle des médicaments vendus en France.",
    ],
    mots: ["anglais", "traduction", "etranger"],
  },

  // Installer
  {
    id: "pourquoi-installer",
    rubrique: "installer",
    q: "Pourquoi faut-il installer l’app ?",
    r: [
      "Installée sur l’écran d’accueil, Mémédoc peut vous envoyer des notifications et garder vos données sans que le téléphone les efface.",
      "Sur iPhone, les notifications d’une app web ne fonctionnent qu’après l’installation depuis Safari, avec iOS 16.4 ou plus récent. Sur Android, Chrome propose l’installation directement.",
      "Mémédoc ne passe pas par l’App Store ni par Google Play : elle s’installe depuis le navigateur, en quelques secondes, et ne demande aucun accès à vos contacts ou à vos photos.",
    ],
    mots: ["web app", "pwa", "store", "play store", "app store"],
  },
  {
    id: "installer-iphone",
    rubrique: "installer",
    q: "Comment installer Mémédoc sur un iPhone ?",
    r: [
      "Ouvrez memedoc.fr dans Safari. Sur iOS 26 et plus, appuyez sur les trois traits ≡ à gauche de l’adresse, puis sur Partager ; sur un iOS plus ancien, appuyez directement sur Partager (le carré avec une flèche). Choisissez ensuite « Sur l’écran d’accueil », laissez « Ouvrir comme app web » activé, et appuyez sur Ajouter.",
      "Ouvrez ensuite Mémédoc depuis l’icône de Mémé : c’est là que vous activez les notifications. Il faut iOS 16.4 ou plus récent.",
      "Dans Chrome ou un autre navigateur sur iPhone, l’installation n’ouvre pas toujours les notifications : passez par Safari.",
    ],
    mots: ["ipad", "apple", "ios", "safari", "ecran accueil"],
  },
  {
    id: "installer-android",
    rubrique: "installer",
    q: "Comment installer Mémédoc sur Android ?",
    r: [
      "Ouvrez memedoc.fr dans Chrome, puis appuyez sur Installer quand Chrome le propose, ou sur les trois points en haut à droite, puis sur « Installer l’application ».",
      "L’icône de Mémé apparaît alors avec vos autres applications. Ouvrez Mémédoc depuis cette icône.",
    ],
    mots: ["samsung", "chrome", "google", "xiaomi"],
  },
  {
    id: "ordinateur",
    rubrique: "installer",
    q: "Puis-je utiliser Mémédoc sur un ordinateur ?",
    r: [
      "Mémédoc est faite pour le téléphone, qui reste avec vous et peut vous rappeler une prise.",
      "Sur un ordinateur, l’écran d’installation affiche un QR code : visez-le avec l’appareil photo du téléphone, ou tapez l’adresse affichée, pour installer l’app sur le téléphone.",
    ],
    mots: ["pc", "mac", "tablette", "qr code", "windows"],
  },
  {
    id: "mise-a-jour",
    rubrique: "installer",
    q: "Comment mettre Mémédoc à jour ?",
    r: [
      "Mémédoc se met à jour toute seule : la nouvelle version s’installe en arrière-plan quand le téléphone est connecté, et s’applique à l’ouverture suivante.",
      "Vous n’avez rien à télécharger, et vos données restent en place.",
    ],
    mots: ["version", "nouveaute"],
  },
  {
    id: "hors-ligne",
    rubrique: "installer",
    q: "Mémédoc fonctionne-t-elle sans connexion ?",
    r: [
      "Oui, une fois installée, Mémédoc fonctionne hors ligne : vous pouvez noter une prise, consulter vos médicaments et chercher dans la base des médicaments sans réseau.",
      "Les notifications et la synchronisation avec un proche demandent, elles, que le téléphone soit connecté.",
    ],
    mots: ["internet", "reseau", "wifi", "avion", "4g"],
  },
  {
    id: "desinstaller",
    rubrique: "installer",
    q: "Comment désinstaller Mémédoc ?",
    r: [
      "Faites d’abord une sauvegarde si vous voulez garder vos données, puis supprimez l’icône comme celle d’une autre application.",
      "Désinstaller efface tout ce que Mémédoc gardait sur le téléphone, sans retour possible. Pour effacer aussi les rappels en attente sur le serveur de notifications, utilisez avant Réglages, puis Mes données, puis Remettre à zéro.",
    ],
    mots: ["supprimer app", "enlever"],
  },

  // Notifications
  {
    id: "notifications-obligatoires",
    rubrique: "notifications",
    q: "Pourquoi les notifications sont-elles obligatoires ?",
    r: [
      "Les rappels sont le travail de Mémédoc : sans notifications, elle ne peut pas vous rappeler ce que disent les réglages saisis depuis votre ordonnance.",
      "Vous choisissez ensuite, médicament par médicament, d’être prévenu quand une prise redevient possible selon vos réglages, à heure fixe, ou pas du tout.",
    ],
  },
  {
    id: "notifications-refusees",
    rubrique: "notifications",
    q: "J’ai refusé les notifications : comment les réactiver ?",
    r: [
      "Ouvrez les réglages du téléphone, puis Notifications, puis Mémédoc, et autorisez les notifications.",
      "Sur Android, le chemin peut aussi passer par Applications, puis Mémédoc, puis Notifications. Revenez ensuite dans Mémédoc et appuyez sur Réessayer.",
    ],
    mots: ["autoriser", "permission", "bloque"],
  },
  {
    id: "notification-pas-arrivee",
    rubrique: "notifications",
    q: "Je n’ai pas reçu de rappel : pourquoi ?",
    r: [
      "Un rappel n’arrive que si les notifications sont autorisées, l’app installée, et le téléphone allumé, chargé et connecté au moment prévu.",
      "Le mode silencieux, « Ne pas déranger », les modes de concentration de l’iPhone ou l’économie d’énergie peuvent retarder ou bloquer un rappel. Vérifiez aussi les heures de silence dans Réglages : un rappel qui tombe la nuit arrive à la fin du silence.",
      "Mémédoc reste un pense-bête : ne comptez pas sur elle seule pour une prise indispensable, et gardez votre ordonnance sous la main.",
    ],
    mots: ["recu", "marche pas", "rien", "fonctionne pas", "retard"],
  },
  {
    id: "choisir-rappel",
    rubrique: "notifications",
    q: "Puis-je choisir quand Mémédoc me rappelle une prise ?",
    r: [
      "Oui, dans la fiche de chaque médicament, choisissez entre « Quand une prise redevient possible », « À heure fixe » (par exemple 08:00 et 20:00) et « Jamais ».",
      "Par défaut, Mémédoc vous prévient quand une nouvelle prise redevient possible d’après vos réglages, si vous en avez besoin. Elle ne vous pousse jamais à prendre.",
    ],
    mots: ["heure fixe", "horaire", "programmer"],
  },
  {
    id: "heures-silence",
    rubrique: "notifications",
    q: "Mémédoc peut-elle me laisser dormir la nuit ?",
    r: [
      "Oui, les heures de silence coupent les notifications la nuit, de 22:00 à 07:00 par défaut, et vous pouvez changer ces heures dans Réglages.",
      "Un rappel qui tomberait pendant le silence arrive à la fin du silence.",
    ],
    mots: ["nuit", "dormir", "silence", "reveil"],
  },
  {
    id: "relance",
    rubrique: "notifications",
    q: "Qu’est-ce que la relance ?",
    r: [
      "La relance est un second rappel, envoyé si rien n’a été noté après un délai que vous choisissez dans Réglages.",
      "Elle sert si vous avez vu la première notification sans avoir le temps de noter votre prise.",
    ],
  },
  {
    id: "boutons-notification",
    rubrique: "notifications",
    q: "Puis-je noter une prise depuis la notification ?",
    r: [
      "Sur Android, oui : la notification propose « J’ai pris » et « Plus tard (30 min) ».",
      "Sur iPhone, ces boutons n’existent pas pour les apps web : un appui sur la notification ouvre Mémédoc, où vous notez la prise.",
    ],
    mots: ["plus tard", "bouton", "repousser"],
  },
  {
    id: "ton-mamie",
    rubrique: "notifications",
    q: "Comment changer la façon dont Mémé me parle ?",
    r: [
      "Dans Réglages, puis Mémé, choisissez Tutoiement, Vouvoiement, ou Sobre, sans Mémé : le choix vaut pour toute l’interface et pour les notifications.",
      "Au même endroit, vous changez le prénom ou le surnom qu’elle emploie, et le mot pour vos traitements : médicaments, médocs, pilules ou cachets. Ces choix ne changent que les phrases, jamais un calcul.",
    ],
    mots: ["tutoiement", "vouvoiement", "sobre", "surnom", "prenom", "meme"],
  },

  // Médicaments
  {
    id: "ajouter-medicament",
    rubrique: "medicaments",
    q: "Comment ajouter un médicament ?",
    r: [
      "Dans « Mes rappels », sous-onglet Médicaments, appuyez sur « Ajouter un médicament », puis scannez la boîte ou tapez son nom.",
      "Recopiez ensuite depuis votre ordonnance la dose par prise, l’intervalle minimum entre deux prises et le maximum de prises par jour. Vous pouvez ajouter des consignes, comme « pendant un repas », et une date de fin de traitement.",
      "Avant 18 ans, ce bouton n’apparaît pas : les médicaments sont ajoutés par un parent, depuis son téléphone relié.",
    ],
    mots: ["nouveau", "creer", "saisir"],
  },
  {
    id: "chercher-par-nom",
    rubrique: "medicaments",
    q: "D’où vient la liste des médicaments ?",
    r: [
      "La liste vient de la base de données publique des médicaments, publiée par l’ANSM, la HAS et l’Assurance maladie sous Licence Ouverte, et embarquée dans l’app.",
      "Tapez quelques lettres, par exemple « lamal », et choisissez « LAMALINE, gélule » : le nom, la forme et les substances actives se remplissent. La recherche se fait sur votre téléphone, sans rien envoyer.",
      "Aucune posologie n’est reprise de cette base : la dose et les intervalles restent ceux de votre ordonnance.",
      "Toute la liste se consulte sur la page Base des médicaments : comparez un médicament à sa fiche officielle et signalez une erreur.",
    ],
    mots: ["bdpm", "base publique", "nom", "liste", "erreur", "composition"],
    liens: [{ texte: "Base des médicaments", href: "/medicaments" }],
  },
  {
    id: "scanner-boite",
    rubrique: "medicaments",
    q: "Comment scanner la boîte d’un médicament ?",
    r: [
      "Dans l’ajout d’un médicament, appuyez sur « Scanner la boîte » : la caméra s’ouvre dans l’app. Visez le petit carré noir et blanc imprimé sur la boîte, jusqu’au bip.",
      "Ce code, le Data Matrix, identifie exactement le médicament. Les boîtes plus anciennes portent un code-barres classique, qui marche aussi. L’image est lue sur le téléphone : elle n’est ni gardée ni envoyée.",
      "Si la caméra est refusée, autorisez-la dans les réglages du téléphone, ou tapez le nom du médicament.",
    ],
    mots: ["code barre", "datamatrix", "photo", "camera", "appareil photo", "cip"],
  },
  {
    id: "medicament-introuvable",
    rubrique: "medicaments",
    q: "Mon médicament n’est pas dans la liste : que faire ?",
    r: [
      "Saisissez-le à la main : son nom, sa dose par prise, et ses substances actives si vous voulez que Mémédoc les additionne.",
      "Un médicament vendu hors de France, une préparation de pharmacie ou un produit retiré du marché peuvent manquer à la base.",
    ],
    mots: ["absent", "introuvable", "trouve pas", "manque", "etranger"],
  },
  {
    id: "lire-ordonnance",
    rubrique: "medicaments",
    q: "Comment faire lire mon ordonnance par une IA ?",
    r: [
      "Dans « Mes rappels », sous-onglet Médicaments, touchez « J’ai une ordonnance », copiez le texte, collez-le dans l’IA de votre choix (ChatGPT, Claude, Gemini, Mistral…) avec une photo de votre ordonnance, puis copiez le code qu’elle vous donne (il commence par MEMEDOC1) et collez-le dans le champ « Collez le code de l’IA », puis « Importer le code ». Ce code n’est pas un lien : il se copie, il ne s’ouvre pas.",
      "Dès que le code est collé, Mémédoc ouvre un écran de vérification : comparez chaque ligne avec votre ordonnance, complétez ce que l’IA n’a pas pu lire, cochez « J’ai vérifié » et enregistrez.",
      "Si l’ordonnance n’écrit pas d’intervalle entre deux prises, Mémédoc affiche celui de la notice officielle trouvé par l’IA, ou à défaut 24 h divisées par le nombre de prises par jour. C’est une recommandation à confirmer avec votre pharmacien : le champ reste vide tant que vous ne l’avez pas repris.",
    ],
    mots: ["ia", "intelligence artificielle", "photo ordonnance", "chatgpt", "claude", "gemini", "mistral", "code", "coller", "intervalle"],
  },
  {
    id: "espacer-medicaments",
    rubrique: "medicaments",
    q: "Deux médicaments ne doivent pas se prendre en même temps : comment faire ?",
    r: [
      "Si votre médecin, votre pharmacien ou la notice vous demande de les espacer, ouvrez la fiche de l’un d’eux dans « Mes rappels », puis touchez « Espacer d’un autre médicament » : choisissez l’autre médicament et tapez l’écart en heures qu’on vous a donné. Mémédoc n’en propose aucun.",
      "L’écart vaut dans les deux sens. La carte du jour dit alors « à partir de 10:00 (2 h après Acupan) », une prise notée trop près demande une confirmation, et les notifications attendent la fin de l’écart.",
      "Mémédoc ne décide jamais seul que deux médicaments doivent être espacés : sans réglage, rien ne change.",
    ],
    mots: ["espacer", "decaler", "alterner", "en meme temps", "ecart", "melanger", "interaction", "deux medicaments"],
  },
  {
    id: "prendre-ensemble",
    rubrique: "notifications",
    q: "Je prends plusieurs médicaments à la même heure : vais-je recevoir plusieurs notifications ?",
    r: [
      "Non. Les médicaments d’une même personne réglés à la même heure fixe (« 08:00 ») arrivent dans une seule notification qui les nomme tous, avec « J’ai tout pris ».",
      "Sur l’écran Aujourd’hui, ils se retrouvent aussi ensemble, d’une heure avant à trois heures après, avec un seul bouton « J’ai tout pris ». Si l’une des prises ne respecte pas vos réglages, rien n’est noté : notez-les alors une par une sur leurs cartes.",
    ],
    mots: ["ensemble", "meme heure", "matin", "soir", "midi", "tout pris", "plusieurs notifications", "groupe"],
  },
  {
    id: "ordonnance-confidentialite",
    rubrique: "medicaments",
    q: "La photo de mon ordonnance est-elle envoyée à Mémédoc ?",
    r: [
      "Non, la photo part seulement chez l’IA que vous choisissez, dans votre propre compte ; Mémédoc ne la reçoit jamais.",
      "Les conditions de cette IA s’appliquent alors à la photo. Si vous préférez que rien ne sorte de votre téléphone, choisissez « Sans IA, sur le téléphone » pour une ordonnance imprimée ou en PDF : Mémédoc la lit sur l’appareil, et vous vérifiez chaque ligne. Vous pouvez aussi saisir vos médicaments à la main ou scanner les boîtes.",
    ],
    mots: ["vie privee", "envoi", "donnees ordonnance"],
  },
  {
    id: "modifier-medicament",
    rubrique: "medicaments",
    q: "Comment modifier ou supprimer un médicament ?",
    r: [
      "Dans « Mes rappels », sous-onglet Médicaments, ouvrez la fiche du médicament : vous y changez chaque valeur, ou vous le supprimez.",
      "Si votre médecin change votre ordonnance, modifiez la fiche le jour même, pour que les rappels suivent la nouvelle prescription.",
    ],
    mots: ["changer", "corriger", "effacer medicament"],
  },
  {
    id: "fin-traitement",
    rubrique: "medicaments",
    q: "Que se passe-t-il à la fin de mon traitement ?",
    r: [
      "Après la date de fin saisie dans la fiche, le médicament quitte l’écran du jour et n’envoie plus de rappel.",
      "Vous pouvez aussi le marquer Terminé dans sa fiche. Ses prises restent dans le Calendrier. Pour seulement couper ses notifications, touchez la pause en haut de sa carte, ou cochez « Mettre les notifications en pause » dans sa fiche : la carte reste sur l’écran du jour, et vous pouvez toujours noter une prise.",
    ],
    mots: ["pause", "termine", "arreter", "stop"],
  },
  {
    id: "intervalle-maximum",
    rubrique: "medicaments",
    q: "Que veulent dire « intervalle minimum » et « maximum par jour » ?",
    r: [
      "L’intervalle minimum est le temps qui doit séparer deux prises, et le maximum par jour est le nombre de prises au plus dans une même journée, tous deux écrits sur votre ordonnance. La journée va de minuit à minuit, ou commence à l’heure choisie dans Réglages, Début de la journée : le compte repart à zéro à cette heure, mais l’intervalle minimum reste à respecter d’un jour à l’autre.",
      "Par exemple, « 1 gélule toutes les 6 heures, sans dépasser 3 par jour » donne un intervalle de 6 et un maximum de 3. Mettez 0 quand l’ordonnance ne fixe pas de limite. En cas de doute sur la lecture de l’ordonnance, demandez à votre pharmacien.",
    ],
    mots: ["toutes les", "par jour", "24 heures", "minuit", "debut de la journee", "reveil"],
  },

  // Prises
  {
    id: "noter-prise",
    rubrique: "prises",
    q: "Comment noter une prise ?",
    r: [
      "Sur l’écran Aujourd’hui, appuyez sur « J’ai pris maintenant » sous le médicament que vous venez de prendre.",
      "Une erreur ? Le bouton Annuler reste affiché 10 secondes. Ensuite, le Calendrier permet de changer l’heure de la prise ou de la supprimer.",
    ],
    mots: ["j ai pris", "enregistrer", "cocher"],
  },
  {
    id: "couleurs",
    rubrique: "prises",
    q: "Que signifient les couleurs des cartes ?",
    r: [
      "En vert, une prise est possible selon vos réglages ; en orange, la grande heure indique la prochaine prise prévue par vos réglages ; en rouge, le maximum ou le plafond que vous avez réglé est atteint.",
      "La carte dit toujours pourquoi : l’intervalle, le maximum du jour, ou le plafond d’une substance. Le vert n’est pas un conseil de prendre : c’est seulement ce que disent vos réglages.",
    ],
    mots: ["vert", "orange", "rouge", "carte", "statut"],
  },
  {
    id: "noter-apres-coup",
    rubrique: "prises",
    q: "J’ai oublié de noter une prise : comment la rattraper dans l’app ?",
    r: [
      "Appuyez sur « Autre heure », choisissez le jour (Aujourd’hui, Hier ou Autre jour, par exemple un jour où vous n’aviez pas votre téléphone), puis l’heure réelle de la prise : les calculs se refont à partir de cette heure.",
      "Si vous choisissez une heure pas encore passée aujourd’hui, l’app vous le dit et vous propose la même heure hier, en un toucher.",
    ],
    mots: ["autre heure", "apres coup", "plus tot", "hier", "autre jour", "oublie"],
  },
  {
    id: "prise-oubliee",
    rubrique: "prises",
    q: "J’ai oublié de prendre mon médicament : que faire ?",
    r: [
      "Mémédoc ne peut pas vous dire s’il faut rattraper une prise oubliée : cela dépend du médicament, et c’est votre notice, votre pharmacien ou votre médecin qui le disent.",
      "La plupart des notices ont un paragraphe « Si vous oubliez de prendre » : lisez-le d’abord. En cas de doute, appelez votre pharmacien. Ne doublez jamais une prise sans avis.",
    ],
    mots: ["oubli", "rattraper", "manque", "sautee", "rate"],
  },
  {
    id: "prise-en-trop",
    rubrique: "prises",
    q: "J’ai pris plus que prévu : que faire ?",
    r: [
      "En cas de malaise, appelez le 15 tout de suite ; sinon, appelez sans attendre votre médecin, un pharmacien ou le centre antipoison de votre région.",
      "Gardez la boîte et l’ordonnance près de vous pour dire ce que vous avez pris, combien et à quelle heure. Notez aussi la prise dans Mémédoc, même hors réglages : les calculs suivants resteront justes.",
      "Les numéros des centres antipoison sont sur centres-antipoison.net.",
    ],
    mots: ["surdosage", "double", "trop", "deux fois", "antipoison", "intoxication"],
    liens: [ANTIPOISON],
  },
  {
    id: "hors-reglages",
    rubrique: "prises",
    q: "Pourquoi Mémédoc me demande-t-elle de confirmer deux fois ?",
    r: [
      "La double confirmation apparaît quand une prise ne respecte pas vos réglages : trop tôt après la précédente, au-delà du maximum du jour, ou au-delà d’un plafond.",
      "Mémédoc explique ce qui bloque, puis vous laisse noter la prise si vous l’avez déjà avalée, pour que les calculs suivants restent justes. La prise est marquée « notée hors réglages » dans le Calendrier.",
    ],
    mots: ["confirmer", "trop tot", "bloque", "refuse"],
  },
  {
    id: "changer-heure",
    rubrique: "prises",
    q: "Comment corriger l’heure d’une prise ?",
    r: [
      "Dans le Calendrier, appuyez sur « Changer l’heure » à côté de la prise, puis saisissez la bonne heure.",
      "Une heure dans le futur est refusée. Pour retirer une prise notée par erreur, utilisez Supprimer, au même endroit.",
    ],
    mots: ["modifier heure", "erreur", "supprimer prise"],
  },
  {
    id: "historique-medecin",
    rubrique: "prises",
    q: "Comment montrer mes prises à mon médecin ?",
    r: [
      "Dans le Calendrier, « PDF pour le médecin » crée un fichier à apporter à votre rendez-vous ou à envoyer, et « Tableau » donne un fichier à ouvrir dans un tableur.",
      "Les deux ne gardent que l’onglet ouvert : Médicaments par défaut, sans les rappels du quotidien comme boire de l’eau. L’onglet Tout les ajoute.",
      "Ce fichier CSV s’ouvre dans Excel, Numbers ou Google Sheets, et s’enregistre dans Fichiers, iCloud Drive ou Google Drive depuis la feuille de partage du téléphone.",
    ],
    mots: ["export", "pdf", "imprimer", "csv", "excel", "rendez vous", "quotidien", "tout"],
  },
  {
    id: "changement-heure",
    rubrique: "prises",
    q: "Mémédoc gère-t-elle le passage à l’heure d’été ou d’hiver ?",
    r: [
      "Oui, Mémédoc compte les intervalles en durée réelle : 6 heures après 23:00 la veille du passage à l’heure d’été donnent 06:00, pas 05:00.",
      "Une heure saisie qui n’existe pas ce jour-là est décalée vers l’avant, et une heure vue deux fois prend la plus tardive, ce qui est le choix prudent.",
    ],
    mots: ["heure ete", "heure hiver", "fuseau", "voyage", "decalage"],
  },

  // Repères
  {
    id: "plafond-substance",
    rubrique: "reperes",
    q: "Qu’est-ce que le plafond d’une substance ?",
    r: [
      "Le plafond est la quantité maximale d’une substance active sur 24 heures, additionnée sur tous vos médicaments qui la contiennent.",
      "Une même substance se cache souvent dans plusieurs boîtes : le paracétamol, par exemple, est présent dans de nombreux antidouleurs et médicaments contre le rhume. Mémédoc fait le total pour vous, d’après les substances de chaque fiche.",
    ],
    mots: ["molecule", "substance active", "total", "cumul", "additionner"],
  },
  {
    id: "repere-paracetamol",
    rubrique: "reperes",
    q: "Pourquoi Mémédoc affiche-t-elle 3 g pour le paracétamol ?",
    r: [
      "Sans plafond saisi, Mémédoc reprend pour le paracétamol le repère public de l’ANSM : 3 000 mg sur 24 heures au maximum sans ordonnance, pour un adulte de plus de 50 kg.",
      "C’est une recommandation, pas une obligation. Si une prise vous ferait dépasser ce repère, Mémédoc vous demande de cocher que vous devez d’abord en parler à votre médecin ou à votre pharmacien, puis « Prendre quand même » note la prise.",
      "Ce repère vaut pour un adulte : pour un enfant ou une personne de moins de 50 kg, demandez la bonne valeur à votre médecin ou à votre pharmacien.",
    ],
    mots: ["ansm", "3000", "3 g", "4 g", "doliprane", "dafalgan", "efferalgan", "maximum paracetamol"],
  },
  {
    id: "ordonnance-prime",
    rubrique: "reperes",
    q: "Mon ordonnance prévoit plus que le repère : qui a raison ?",
    r: [
      "Votre ordonnance passe toujours avant le repère : votre médecin connaît votre situation.",
      "Quand une fiche prévoit plus que le repère sur 24 heures, Mémédoc vous demande une seule fois si l’ordonnance a bien été lue. Une fois confirmé, c’est l’ordonnance qui devient votre plafond, et l’alerte ne revient plus.",
    ],
    mots: ["4000", "prescription", "medecin a prescrit", "depasser"],
  },
  {
    id: "changer-plafond",
    rubrique: "reperes",
    q: "Comment fixer mon propre plafond ?",
    r: [
      "Dans Réglages, la rubrique « Plafonds par substance » liste chaque substance de vos médicaments : saisissez la quantité sur 24 heures écrite par votre médecin, puis Enregistrer.",
      "Un plafond au-dessus du repère public demande une confirmation : ne le relevez que si votre médecin l’a prescrit par écrit. Un champ vidé revient au repère, ou à aucun plafond.",
    ],
    mots: ["regler plafond", "modifier plafond"],
  },
  {
    id: "autres-substances",
    rubrique: "reperes",
    q: "Pourquoi n’y a-t-il un repère que pour le paracétamol ?",
    r: [
      "Mémédoc n’affiche un repère que s’il vient d’une source publique vérifiée, et aujourd’hui seul celui du paracétamol est en place.",
      "Pour les autres substances, comme l’ibuprofène ou la codéine, aucun plafond ne s’applique tant que vous n’en saisissez pas un depuis votre ordonnance.",
    ],
    mots: ["ibuprofene", "codeine", "tramadol", "advil", "nurofen", "aspirine"],
  },
  {
    id: "deux-medicaments-ensemble",
    rubrique: "reperes",
    q: "Puis-je prendre deux médicaments en même temps ?",
    r: [
      "Mémédoc ne vérifie pas si deux médicaments peuvent se prendre ensemble : seul votre pharmacien ou votre médecin peut vous le dire.",
      "Elle additionne seulement les substances identiques que vous avez saisies, pour respecter les plafonds. Montrez la liste de vos médicaments à votre pharmacien, y compris ceux achetés sans ordonnance.",
    ],
    mots: ["interaction", "melanger", "associer", "compatible", "ensemble"],
  },

  // Autres rappels
  {
    id: "rappel-libre",
    rubrique: "autres-rappels",
    q: "Puis-je me rappeler autre chose qu’un comprimé ?",
    r: [
      "Oui, un rappel libre sert pour tout le reste : une piqûre, un pansement, un soin, un produit à appliquer.",
      "Dans « Mes rappels », sous-onglet Au quotidien, appuyez sur « Ajouter un rappel », écrivez ce que c’est, ajoutez des détails si vous voulez, et choisissez le rythme. Pour un soin prescrit, reprenez le rythme de l’ordonnance.",
    ],
    mots: ["piqure", "injection", "soin", "pansement", "creme", "lotion", "kine", "collyre"],
  },
  {
    id: "idees-rappels",
    rubrique: "autres-rappels",
    q: "D’où viennent les idées de rappels et les conseils de Mémé ?",
    r: [
      "Elles viennent de pages publiques françaises : mangerbouger.fr et santepubliquefrance.fr (Santé publique France), et sante.fr. Chaque idée et chaque conseil nomme sa page et met le lien.",
      "Dans « Mes rappels », sous-onglet Au quotidien, une idée (boire un verre d’eau, bouger 30 minutes, se lever et marcher un peu, aérer, fruits et légumes) remplit le formulaire d’un rappel : vous changez ce que vous voulez avant d’enregistrer.",
      "Ce sont des repères, pas des obligations : si votre médecin vous a donné une autre consigne, c’est elle qui compte. Les conseils pour se soulager sans médicament sont sur la page Conseils de Mémé, et aucun ne remplace l’avis de votre médecin.",
    ],
    liens: [{ texte: "page Conseils de Mémé", href: "/conseils" }],
    mots: ["idee", "eau", "boire", "bouger", "sport", "marcher", "aerer", "fruits", "conseil", "astuce", "remede", "grand mere"],
  },
  {
    id: "rythme-rappel",
    rubrique: "autres-rappels",
    q: "Quels rythmes peut-on choisir pour un rappel libre ?",
    r: [
      "Trois rythmes sont possibles : après la dernière fois (toutes les 8 heures, tous les 2 jours…), à heures fixes (chaque jour à 08:00 et 20:00, par exemple), ou jamais, pour noter sans notification.",
      "Sur l’écran Aujourd’hui, la carte du rappel affiche le prochain rappel, et vous appuyez sur « C’est fait » quand c’est fait.",
    ],
    mots: ["rythme", "frequence", "tous les jours", "c est fait"],
  },
  {
    id: "rappel-libre-calcul",
    rubrique: "autres-rappels",
    q: "Mémédoc vérifie-t-elle mes rappels libres comme mes médicaments ?",
    r: [
      "Non, un rappel libre n’a ni maximum, ni substance, ni intervalle minimum : Mémédoc le rappelle au rythme choisi, sans rien calculer d’autre.",
      "Rien ne vous empêche de noter « C’est fait » plus tôt. Pour un médicament, préférez une fiche de médicament, qui tient compte de l’ordonnance.",
    ],
  },

  // Proche
  {
    id: "suivre-proche",
    rubrique: "proche",
    q: "Puis-je suivre les prises d’un proche ?",
    r: [
      "Oui, au premier lancement, choisissez « Celles d’un proche » et donnez son prénom : Mémé parle alors de ses médicaments.",
      "Les phrases et les notifications le nomment : « D’après les réglages, la prochaine prise de Jeanne est possible ». Choisissez « Les miennes et celles d’un proche » pour suivre les deux. Ensuite, Réglages, puis Personnes suivies, permet de changer un prénom ou d’ajouter une personne.",
    ],
    mots: ["aidant", "parent", "enfant", "mere", "pere", "conjoint", "personne agee"],
  },
  {
    id: "synchroniser",
    rubrique: "proche",
    q: "Comment partager le suivi entre deux téléphones ?",
    r: [
      `Sur le premier téléphone, ouvrez Réglages, « ${NOM_SYNCHRO} », puis « Inviter un proche » : cochez ce que vous envoyez, puis un QR code et un code s’affichent, par exemple K7P4-QX2M. « Envoyer le code » le fait partir par SMS ou par e-mail. Sur le second, ouvrez Réglages, « ${NOM_SYNCHRO} », puis « J’ai un code » : scannez le QR code ou tapez le code.`,
      "Chaque téléphone choisit ce qu’il envoie. Celui qui rejoint n’envoie rien tant qu’il ne coche personne : il reçoit seulement. Ensuite, les deux téléphones se mettent à jour tout seuls dès que leurs deux apps sont ouvertes en même temps.",
      "« Synchroniser » prévient l’autre téléphone par une notification, s’il les a activées. Un aidant qui suit plusieurs familles peut ranger ses liens dans des dossiers (« Famille 1 ») : ces dossiers restent sur son téléphone.",
    ],
    mots: ["synchro", "partager", "code", "deux telephones", "inviter", "qr code", "scanner", "sms", "famille", "dossier"],
  },
  {
    id: "enfant-telephone",
    rubrique: "proche",
    q: "Mon enfant a son propre téléphone : qui ajoute ses médicaments ?",
    r: [
      `Avant 18 ans, ce sont ses parents. Au premier lancement, quand votre enfant choisit « Moins de 18 ans », un QR code s’affiche tout de suite : sur votre téléphone, ouvrez Réglages, « ${NOM_SYNCHRO} », puis « J’ai un code », et scannez-le. Votre téléphone doit avoir un âge d’adulte renseigné.`,
      "Vous ajoutez ensuite ses médicaments depuis votre téléphone, en recopiant l’ordonnance ou la notice : ils arrivent sur le sien tout seuls. Lui reçoit les rappels et note ses prises, que vous voyez ; il ne peut ni ajouter ni changer un médicament.",
      "Ce n’est pas un contrôle parental : un enfant peut toujours désinstaller l’app ou effacer ses données.",
    ],
    mots: ["ado", "adolescent", "mineur", "fils", "fille", "college", "moins de 18 ans", "parent"],
  },
  {
    id: "laisser-gerer",
    rubrique: "proche",
    q: "Puis-je laisser un proche gérer mes médicaments ?",
    r: [
      `Oui. Une fois vos deux téléphones reliés, ouvrez Réglages, « ${NOM_SYNCHRO} », « Modifier » à côté de son nom, et cochez « Laisser … gérer mes médicaments ». Les fiches qu’il ajoute pour vous ne se modifient plus sur votre téléphone, où elles disent « Réglé par … ».`,
      "Vous pouvez toujours ajouter, modifier et supprimer vos propres fiches, et décocher la case quand vous voulez.",
    ],
    mots: ["aidant", "gerer", "confier", "fils", "fille", "personne agee"],
  },
  {
    id: "synchro-ouverts",
    rubrique: "proche",
    q: "Pourquoi les deux téléphones doivent-ils être ouverts en même temps ?",
    r: [
      "Les prises passent directement d’un téléphone à l’autre, sans être stockées sur un serveur : les deux doivent donc être allumés, connectés et sur Mémédoc au même moment. Il suffit d’ouvrir l’app : la mise à jour se fait toute seule. « Synchroniser » sert seulement à prévenir l’autre téléphone.",
      "C’est ce qui garantit que vos données de santé ne restent nulle part ailleurs que sur vos deux téléphones.",
    ],
    mots: ["synchronisation marche pas", "echec synchro"],
  },
  {
    id: "synchro-securite",
    rubrique: "proche",
    q: "La synchronisation avec un proche est-elle sûre ?",
    r: [
      "Oui, la connexion entre les deux téléphones est chiffrée, et le code de 8 caractères sert à vérifier qu’aucun intermédiaire ne s’y est glissé.",
      "Le serveur de mise en relation ne connaît pas le code et ne voit passer aucune prise. Ne donnez le code qu’à la personne qui doit voir vos prises.",
    ],
    mots: ["chiffre", "securite", "pirate"],
  },

  // Données
  {
    id: "ou-donnees",
    rubrique: "donnees",
    q: "Où sont enregistrées mes données ?",
    r: [
      "Vos médicaments et vos prises sont enregistrés dans le stockage de votre téléphone, et sur les téléphones que vous reliez, s’il y en a. Jamais sur un serveur.",
      "Le serveur de rappels reçoit une heure d’envoi et un code tiré au hasard, effacés dès l’envoi, et un code de réveil par téléphone relié. Jamais le nom d’un médicament ni une prise. Le détail est sur la page Confidentialité.",
    ],
    mots: ["serveur", "cloud", "rgpd", "vie privee", "confidentialite", "hebergement"],
    liens: [CONFIDENTIALITE],
  },
  {
    id: "cookies",
    rubrique: "donnees",
    q: "Mémédoc utilise-t-elle des cookies ?",
    r: [
      "Non, Mémédoc n’utilise aucun cookie ni aucun traceur publicitaire, c’est pourquoi aucun bandeau ne vous le demande.",
      "Vos réglages sont gardés sur votre téléphone, dans le stockage de l’app, et ne servent qu’à l’app.",
    ],
    mots: ["traceur", "publicite", "pub", "bandeau", "pistage"],
  },
  {
    id: "sauvegarde",
    rubrique: "donnees",
    q: "Comment sauvegarder mes données ?",
    r: [
      "Dans Réglages, puis Sauvegarde, choisissez un mot de passe et appuyez sur « Enregistrer une sauvegarde » : un fichier .memedoc chiffré est créé.",
      "Sans le mot de passe, personne ne peut lire ce fichier, pas même nous. Rangez-le dans vos documents, iCloud Drive ou Google Drive. Mémé vous propose une sauvegarde si la dernière date de plus d’une semaine.",
    ],
    mots: ["backup", "fichier", "chiffre", "mot de passe"],
  },
  {
    id: "mot-de-passe-oublie",
    rubrique: "donnees",
    q: "J’ai oublié le mot de passe de ma sauvegarde : que faire ?",
    r: [
      "Sans le mot de passe, la sauvegarde ne peut pas être ouverte, et personne ne peut la récupérer pour vous.",
      "Vos données restent sur le téléphone tant que l’app n’est pas désinstallée : faites tout de suite une nouvelle sauvegarde avec un mot de passe que vous notez en lieu sûr.",
    ],
    mots: ["oublie mot de passe", "perdu"],
  },
  {
    id: "changer-telephone",
    rubrique: "donnees",
    q: "Que se passe-t-il si je change de téléphone ?",
    r: [
      "Faites une sauvegarde chiffrée dans Réglages, puis restaurez-la sur le nouveau téléphone avec le même mot de passe.",
      "Les prises déjà présentes ne sont jamais en double. Sans sauvegarde, désinstaller l’app ou effacer les données du navigateur efface tout, sans retour possible.",
    ],
    mots: ["nouveau telephone", "restaurer", "transferer", "perdu", "vole", "casse"],
  },
  {
    id: "tout-effacer",
    rubrique: "donnees",
    q: "Comment tout effacer ?",
    r: [
      "Dans Réglages, puis Mes données, « Remettre à zéro » efface définitivement médicaments, prises, réglages et proches de ce téléphone, ainsi que les rappels en attente sur le serveur de notifications.",
      "L’app redémarre comme au premier jour. Faites une sauvegarde avant si vous voulez pouvoir tout récupérer.",
    ],
    mots: ["remettre a zero", "reinitialiser", "supprimer donnees", "effacer tout"],
  },

  // Urgences
  {
    id: "urgence",
    rubrique: "urgence",
    q: "Qui appeler en cas d’urgence ?",
    r: [
      "En cas d’urgence médicale, appelez le 15, le Samu ; le 112 fonctionne aussi depuis tout téléphone, partout en Europe.",
      "Les personnes sourdes, malentendantes ou qui ne peuvent pas parler joignent les secours par SMS au 114. Pour une intoxication ou un médicament pris par erreur, le centre antipoison de votre région répond jour et nuit : ses numéros sont sur centres-antipoison.net.",
      "Mémédoc n’appelle pas les secours pour vous et ne remplace pas un avis médical.",
    ],
    mots: ["15", "112", "114", "samu", "secours", "malaise", "antipoison", "danger"],
    liens: [ANTIPOISON],
  },
  {
    id: "douleur",
    rubrique: "urgence",
    q: "Ma douleur ne passe pas : Mémédoc peut-elle m’aider ?",
    r: [
      "Non, Mémédoc ne juge pas une douleur : en cas de douleur non soulagée ou de doute, appelez votre médecin ou le 15.",
      "N’augmentez pas vos doses de vous-même pour soulager une douleur. Votre médecin peut adapter le traitement, et votre pharmacien peut vous conseiller entre deux rendez-vous.",
    ],
    mots: ["mal", "souffre", "pas soulage", "antidouleur", "effet"],
  },
  {
    id: "effets-indesirables",
    rubrique: "urgence",
    q: "Je pense avoir un effet indésirable : que faire ?",
    r: [
      "Parlez-en à votre médecin ou à votre pharmacien, et appelez le 15 si les signes sont graves, comme une gêne pour respirer ou un gonflement du visage.",
      "Vous pouvez aussi déclarer un effet indésirable sur signalement.social-sante.gouv.fr. Mémédoc ne recueille aucun signalement.",
    ],
    mots: ["effet secondaire", "allergie", "reaction", "signalement"],
    liens: [{ texte: "signalement.social-sante.gouv.fr", href: "https://signalement.social-sante.gouv.fr" }],
  },
  {
    id: "infaillible",
    rubrique: "urgence",
    q: "Mémédoc peut-elle se tromper ?",
    r: [
      "Oui, comme tout logiciel, Mémédoc peut se tromper ou ne pas envoyer un rappel : votre ordonnance fait foi, et vous restez responsable de vos prises.",
      "Une erreur de saisie, un téléphone éteint, une notification bloquée ou une donnée effacée peuvent fausser ce qu’elle affiche. Le détail est sur la page Mentions légales et limites.",
    ],
    mots: ["erreur", "bug", "fiable", "responsabilite"],
    liens: [LIMITES],
  },
  {
    id: "contact",
    rubrique: "urgence",
    q: "Comment signaler un problème ou poser une question ?",
    r: [
      "Écrivez à l’adresse donnée sur la page Mentions légales et limites : décrivez le téléphone, la version du système et ce qui s’est passé.",
      "Ne joignez jamais votre ordonnance ni vos données de santé à un message : nous n’en avons pas besoin pour vous répondre. Pour une question de santé, adressez-vous à votre médecin ou à votre pharmacien.",
    ],
    mots: ["contacter", "email", "bug", "suggestion", "aide"],
    liens: [MENTIONS],
  },
];
