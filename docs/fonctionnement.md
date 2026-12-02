# Fonctionnement technique

## Principe : aucune donnée de santé sur un serveur

| Où | Ce qui s'y trouve |
|---|---|
| **Le téléphone** (IndexedDB) | Médicaments, substances, prises, plafonds, réglages. C'est le seul endroit où vivent les données de santé. |
| **L'hébergement de l'app** | Un site statique (HTML, JS, base des médicaments). Il ne reçoit aucune donnée. |
| **Le relais** | Pour les rappels : un abonnement Web Push, une heure d'envoi et un jeton aléatoire, effacés dès l'envoi. Pour la synchronisation : l'offre et la réponse WebRTC, en mémoire, le temps de la mise en relation, et un jeton de réveil aléatoire par téléphone lié, avec l'abonnement push. Pour « Prévenir quand c'est fait » : un jeton aléatoire par téléphone lié et par rappel suivi, au plus 100 jetons par téléphone (décision 79). Pour les statistiques : au plus un signal par jour fait seulement de « vrai », dont il garde des totaux par jour. |
| **Le serveur STUN** (Cloudflare sur memedoc.fr, ou coturn) | L'adresse IP du téléphone, au moment d'une synchronisation, pour que les deux téléphones se trouvent. Rien de ce qu'ils échangent. |

Aucun compte, aucune adresse e-mail, aucun nom de médicament ne transite par un serveur.

## Règles de calcul

Le code est dans `src/lib/calcul/`, sans dépendance et entièrement testé. Tous les instants sont stockés en UTC (millisecondes) ; l'heure locale n'intervient qu'à l'affichage et à la saisie.

### Prochaine prise possible

Pour un médicament, la prochaine prise possible est **la plus tardive** de ces heures :

1. **Intervalle** : dernière prise + intervalle minimum.
2. **Maximum par jour** : si *n* prises ont eu lieu depuis le début de la journée (minuit en heure locale, ou l'heure choisie dans Réglages, Début de la journée) et *n* ≥ max, le début de la journée suivante. Chaque journée repart à zéro ; l'intervalle, lui, compte d'un jour à l'autre (décisions 81 et 86).
3. **Plafond de substance** : l'heure à partir de laquelle une prise de plus ne ferait dépasser aucun plafond, en faisant « sortir » les prises les plus anciennes de la fenêtre.

Pour les plafonds de substances seulement, une prise compte dans la fenêtre glissante qui se termine à *t* si elle a eu lieu strictement après *t* − 24 h et au plus tard à *t*.

### Vérification d'une prise

Avant d'enregistrer, `verifierPrise` contrôle l'intervalle avec la prise la plus proche (avant **ou après**), le maximum sur le jour de la prise (prises plus récentes de ce jour comprises), et chaque plafond sur **toutes** les fenêtres de 24 h qui contiennent la prise. Une prise oubliée notée après coup peut donc être signalée parce qu'elle surcharge une fenêtre qui contient des prises plus récentes.

### Fuseaux et changements d'heure

- L'intervalle et la fenêtre de 24 h sont des durées réelles : 6 h après 23:00 la veille du passage à l'heure d'été donnent 06:00, pas 05:00.
- Une heure saisie qui n'existe pas (02:30 au passage à l'heure d'été) est décalée vers l'avant (03:30).
- Une heure saisie ambiguë (02:30 vue deux fois au passage à l'heure d'hiver) prend la plus tardive des deux, ce qui est le choix prudent.
- Le calendrier des prises (onglet Calendrier) est regroupé par jour local.

### Aucune règle médicale cachée

Les intervalles, maximums et plafonds viennent de l'ordonnance saisie par l'utilisateur. Seule exception, des repères publics sourcés (`PLAFONDS_REFERENCE` dans `src/lib/calcul/substances.ts`, décision 18) : aujourd'hui le paracétamol, 3 000 mg sur 24 h au maximum sans ordonnance pour un adulte de plus de 50 kg (ANSM, dossier « Le paracétamol », 2024).

- Sans plafond saisi pour la substance, le repère s'applique. Une prise qui le dépasserait demande de cocher « je dois d'abord en parler à mon médecin ou à mon pharmacien », puis « Prendre quand même » la note, marquée hors réglages.
- Quand l'ordonnance d'un médicament permet plus que le repère sur 24 h (maximum de prises × quantité par prise), l'éditeur demande une seule fois si on l'a bien lue. Confirmé, ce total devient le plafond de l'utilisateur : l'ordonnance prime, et l'alerte ne revient plus.
- Dans Réglages, relever un plafond au-dessus du repère demande aussi une confirmation, une seule fois.

## Rappels

1. À chaque prise, suppression ou changement de réglage, l'app recalcule la liste des rappels (`src/lib/rappels/planifier.ts`, fonction pure) : rappel « possible », relance, heures fixes, « plus tard ». Les heures de silence décalent un rappel à la fin du silence.
2. Chaque rappel reçoit un **jeton aléatoire** de 16 octets. Le téléphone garde la correspondance jeton → médicament.
3. Le téléphone envoie au relais **la liste complète** de ses rappels (`PUT /v1/rappels`) : abonnement push, heures et jetons. Le relais remplace les précédents.
4. Toutes les 20 secondes, le relais envoie les rappels échus par Web Push (VAPID), avec le seul jeton comme contenu, puis les efface.
5. Le service worker reçoit le jeton, retrouve le médicament dans IndexedDB et affiche la notification dans le ton choisi.

### API du relais

| Méthode | Chemin | Rôle |
|---|---|---|
| `GET` | `/v1/vapid` | Clé publique VAPID |
| `PUT` | `/v1/rappels` | Remplace les rappels d'un appareil : `{ appareil, abonnement, rappels: [{ id, envoyerA }] }` |
| `DELETE` | `/v1/appareils/:id` | Supprime tous les rappels d'un appareil |
| `GET` (WebSocket) | `/v1/signal?salle=…` | Mise en relation WebRTC |
| `POST` | `/v1/compteurs` | Signal anonyme : `{ installation?, jour?, semaine?, mois? }`, chaque valeur `true`, rien d'autre |
| `GET` | `/v1/admin/etat` | L'inscription d'une première passkey est-elle ouverte ? |
| `POST` | `/v1/admin/inscription/options`, `/verification` | Inscrire une passkey (code du journal, ou session ouverte) |
| `POST` | `/v1/admin/connexion/options`, `/verification` | Se connecter par passkey : renvoie un jeton de session (8 h, en mémoire) |
| `GET` | `/v1/admin/stats?depuis=AAAA-MM-JJ` | Totaux par jour et appareils avec des rappels (session requise) |
| `GET`, `DELETE` | `/v1/admin/cles`, `/v1/admin/cles/:id` | Lister ou retirer les passkeys (session requise) |
| `GET` | `/sante` | Vérification de fonctionnement |

Limites : 50 rappels par appareil, aucun rappel au-delà de 8 jours, 120 requêtes par minute et par adresse (compteur en mémoire, vidé chaque minute).

## Synchronisation entre téléphones

1. Le premier téléphone affiche un code de 8 caractères (environ 40 bits d'aléa), en clair et dans un QR code. Le QR code et le message « Envoyer le code » contiennent l'adresse `/?app#rejoindre=CODE` : le code est dans le fragment, jamais envoyé à un serveur. Le second téléphone scanne le QR code dans l'app (photo décodée sur le téléphone, comme les codes-barres), ouvre le lien, ou tape le code.
2. Les deux téléphones rejoignent une **salle** dont le nom est un hash du code : le relais ne connaît pas le code.
3. Le relais transmet l'offre et la réponse WebRTC, puis la connexion devient directe (DTLS).
4. Chaque téléphone envoie une **preuve HMAC** calculée avec le code et les empreintes DTLS des deux côtés. Si un intermédiaire s'est glissé dans la connexion, les empreintes diffèrent et l'échange est refusé.
5. Chacun envoie les personnes qu'il a choisies pour ce lien (aucune par défaut pour celui qui rejoint), plus celles qu'il a reçues de l'autre (`src/lib/sync/personnesPartagees.ts`). La fusion (`src/lib/sync/fusion.ts`) réunit les prises par identifiant (UUID créé sur l'appareil, donc jamais de doublon), propage les suppressions, et garde la version la plus récente d'un médicament modifié des deux côtés.
6. Ensuite, tant que l'app est à l'écran, chaque lien attend son proche dans sa salle (`src/lib/sync/auto.ts`) : dès que les deux apps sont ouvertes, l'échange se refait seul, puis au plus une fois par minute. Le relais ferme une salle restée seule au bout de 2 minutes ; le téléphone en rouvre aussitôt une.
7. Réveil : chaque téléphone confie au relais, avec son abonnement push, un jeton aléatoire par lien, et le donne à l'autre téléphone pendant l'échange direct. « Synchroniser » envoie ce jeton au relais (`POST /v1/reveil`, une fois par minute au plus), qui le pousse au téléphone lié. Celui-ci retrouve le lien dans sa base et écrit lui-même « Papa veut se synchroniser ». Le relais ne connaît aucun nom.
8. « Prévenir quand c'est fait » (décision 79) : le parent tire un jeton aléatoire par fiche suivie, le confie au relais avec son abonnement push et le donne à l'autre téléphone pendant l'échange (`prevenir` dans le message de synchro). Quand la fiche est faite sur le téléphone suivi, celui-ci envoie le jeton au relais (`POST /v1/reveil`) ; hors ligne, il le garde jusqu'au retour du réseau. Le service worker du parent retrouve la fiche par son jeton et écrit lui-même la notification. Un mineur n'a rien à accepter ; un adulte suivi accepte chaque fiche. Le relais garde au plus 100 jetons par téléphone.
9. Les dossiers (« Famille 1 ») ne servent qu'à ranger les liens de l'aidant : ils restent sur son téléphone et ne sont jamais envoyés.

## Base des médicaments

`public/bdpm/medicaments.json` est construit par `scripts/bdpm.ts` (règles dans `src/lib/bdpm/construire.ts`) à partir de la Base de données publique des médicaments : spécialités commercialisées, forme, substances actives et quantité par unité, et correspondance code CIP13 → spécialité pour les codes-barres. Aucune posologie n'est reprise. Le fichier (environ 450 Ko compressé) est mis en cache par le service worker et interrogé uniquement sur le téléphone.

La base est téléchargée à nouveau à chaque construction de l'image Docker, et chaque lundi un redéploiement la rafraîchit (`.github/workflows/base-medicaments.yml`). Si la base publique ne répond pas ou renvoie moins de 5 000 spécialités, la version du dépôt est gardée. Le service worker compare l'empreinte du fichier et le télécharge à nouveau chez chaque utilisateur quand il change.

La recherche (`src/lib/bdpm/recherche.ts`, MiniSearch) est la même dans l'app et sur la page publique `/medicaments` : par nom, par substance active, par code-barres (13 chiffres) ou code CIS (8 chiffres), avec une faute permise dans un mot de 5 lettres ou plus. La page publique montre chaque médicament comme une question de la FAQ (mêmes composants, `src/components/Recherche.tsx`) : forme, substances et quantité par unité, code CIS, codes-barres, lien vers sa fiche officielle et adresse propre (`/medicaments#cis-60234100`). Aucune posologie, aucun repère de dose.

Une erreur se signale depuis chaque fiche (décision 60) : si elle est aussi sur la fiche officielle, le lien mène à la page de contact de la base publique ; si elle n'est que sur Mémédoc (quantité mal lue, médicament manquant), un lien `mailto:` vers l'adresse de contact de l'éditeur ouvre un e-mail déjà rempli (nom, code CIS, ce que Mémédoc affiche). Rien ne passe par un serveur de Mémédoc : la personne écrit depuis sa propre messagerie. Dans l'app, le lien « Vérifier ou signaler une erreur », en bas de l'étape « Quel médicament ? », ouvre cette page sur le médicament choisi.

## Codes-barres

Le scanner (`src/components/Scanner.tsx`, décision 70) ouvre la caméra arrière dans l'app (`getUserMedia`, vidéo muette et `playsinline` pour l'iPhone) et lit en continu, toutes les 120 ms environ, la partie de l'image qui est sous le cadre de visée. Le décodage se fait sur le téléphone par [zxing-wasm](https://github.com/Sec-ant/zxing-wasm), servi par l'app elle-même (`src/lib/import/scanner.ts`) : aucune image n'est gardée ni envoyée. Un code lu donne un bip (Web Audio) et une vibration là où le navigateur la permet. Le même scanner lit le Data Matrix ou le code-barres d'une boîte (Data Matrix, EAN-13, code 128), et le QR code d'une invitation à synchroniser (QR code seulement). L'objectif par défaut et « Changer d'objectif » sont réglés par `src/lib/import/objectifs.ts` (caméra virtuelle de l'iPhone, sinon grand-angle principal ; choix retenu dans le navigateur du téléphone). Les scénarios le jouent avec une fausse caméra de Chromium qui filme un vrai code dessiné par `e2e/camera.ts`. Le Data Matrix GS1 contient l'identifiant (01) suivi d'un GTIN-14 « 0 + CIP13 » ; les boîtes plus anciennes portent un EAN-13 commençant par 34009.

## Sauvegarde

Fichier `.memedoc` : JSON chiffré en AES-GCM 256 bits, clé dérivée du mot de passe par PBKDF2-SHA-256 (310 000 itérations). La restauration fusionne avec les données présentes, comme une synchronisation.
