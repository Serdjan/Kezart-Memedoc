<p align="center">
  <img src="public/mascotte/joyeuse.webp" alt="" width="120" height="120">
</p>

<h1 align="center">Mémédoc</h1>

<p align="center">
  <strong>Un pense-bête pour ses médicaments, ses gestes du quotidien, ses soins, son cycle et ses proches, sans compte et sans que ses données quittent le téléphone.</strong>
</p>

<p align="center">
  Web app installable (PWA) · Français · Hors ligne · Notifications · Partage avec un proche
</p>

---

Après une opération ou pendant un traitement court, on prend souvent plusieurs médicaments, chacun avec l'intervalle et le maximum par jour écrits sur l'ordonnance. Fatigué, sous antidouleurs, on ne sait plus à quelle heure on a pris quoi. Mémédoc est un pense-bête : on y note ses prises, et elle rappelle, d'un coup d'œil, ce que disent les réglages qu'on a saisis :

- **À quelle heure ai-je pris quoi ?** Et quand vient la prochaine prise prévue par mes réglages.
- **Combien en ai-je pris aujourd'hui, et hier ?**
- **Est-ce que j'approche du plafond que j'ai réglé pour une substance ?** Le paracétamol, par exemple, est présent dans de nombreux médicaments : Mémédoc l'additionne sur l'ensemble de ce qu'on a noté.

<p align="center">
  <img src="docs/captures/aujourdhui-clair.png" alt="Écran Aujourd’hui en thème clair : une carte par médicament, avec son état et le bouton « J’ai pris maintenant »" width="280">
  &nbsp;&nbsp;
  <img src="docs/captures/aujourdhui-sombre.png" alt="Le même écran en thème sombre" width="280">
</p>

> [!IMPORTANT]
> Mémédoc est **un pense-bête**, **pas un dispositif médical**, et ne donne **aucun conseil de dose**. Elle applique les valeurs que l'utilisateur saisit à partir de son ordonnance et, à défaut, un repère public sourcé (ANSM) qui reste une recommandation. Elle n'est pas infaillible : voir [ses limites](#limites). En cas de douleur non soulagée ou de doute, appelez votre médecin ou le 15.

## Fonctionnalités

- **Une carte par médicament**, triée par prochaine prise prévue : « Possible selon les réglages », « Selon les réglages : à partir de 14:00 » avec compte à rebours, « Maximum atteint ». Chaque état rappelle les valeurs saisies, jamais une permission.
- **Prise oubliée** notée à l'heure réelle, **double confirmation** si une prise ne respecte pas les réglages, **annulation** pendant 10 secondes.
- **Contrôle croisé des substances** sur tous les médicaments, avec un plafond réglable par substance.
- **Notifications** quand une prise redevient possible, à heure fixe, ou jamais ; relance, « Plus tard », heures de silence ; ton au choix : Mémé qui tutoie, Mémé qui vouvoie, ou sobre.
- **Ajout rapide** d'un médicament : scanner en direct de la boîte (caméra lue sur le téléphone), recherche dans la base publique des médicaments embarquée, ou lecture de l'ordonnance : sur le téléphone d'abord, sans que rien n'en sorte, ou par l'IA de son choix, qui donne un code à coller dans l'app.
- **Mes rappels** : Mémé demande au premier lancement ce qu'elle doit rappeler (médicaments, cycle, autres soins) et n'affiche que cela, un sous-onglet par suivi.
- **Durée du traitement** : le nombre de jours écrit sur l'ordonnance, ou deux appuis sur le calendrier ; à la fin, les rappels s'arrêtent.
- **Suivi des cycles** : règles, flux, symptômes et note par jour ; une fourchette pour les prochaines règles, tirée des derniers cycles, qui s'élargit quand ils varient. Aucune prédiction de fertilité.
- **Le maximum se compte par jour**, de minuit à minuit ou à partir de l'heure choisie pour le début de la journée ; une prise oubliée se note après coup, sur le bon jour.
- **Calendrier** des prises jour par jour, heure d'une prise modifiable après coup, export CSV (Excel, Sheets) et PDF pour le médecin.
- **Partage avec un proche** : on relie deux téléphones par un QR code ou un code à taper, chacun choisit ce qu'il envoie, et ils se mettent à jour tout seuls dès que les deux apps sont ouvertes, directement entre eux, sans serveur de stockage. Chaque prise garde qui l'a notée.
- **Accueil personnalisé** : Mémé demande comment t'appeler, tutoiement ou vouvoiement, le mot que tu emploies (médicaments, médocs, pilules…) et ta tranche d'âge, la seule réponse obligatoire. Ces choix ne changent que les phrases, jamais un calcul. Le tutoiement ou le vouvoiement suit dans toute l'interface. Tutoriel d'installation iPhone et Android intégré.
- **Pour soi ou pour un proche** : un aidant qui note les prises d'une autre personne voit des phrases à son sujet (« D'après les réglages, la prochaine prise de Jeanne est possible »). Un adolescent a son propre compte, relié à celui d'un parent.
- **Mémé propose, sans insister** : activer les notifications une fois l'app installée, faire une sauvegarde au bout d'une semaine.
- **Limites, politique de confidentialité et mentions légales** dans l'app, en clair.
- **Remise à zéro** en un bouton, avec un rappel clair : désinstaller l'app ou effacer les données du navigateur efface tout.
- **Hors ligne d'abord**, **sauvegarde chiffrée** par mot de passe, thème clair et sombre, gros boutons, accessible aux lecteurs d'écran.

## Mémé

Mémédoc, c'est « Mémé doc » et « mes médocs ». Mémé te rappelle ce que disent tes réglages, sans jamais donner de conseil : elle reformule seulement ce que montrent les cartes, à partir des valeurs de ton ordonnance. Elle se fait discrète si tu préfères un ton sobre.

## Limites

Mémédoc aide à ne pas oublier ; elle ne garantit rien. Elle est gratuite et fournie telle quelle.

- Une erreur reste possible, de saisie, de calcul ou d'affichage : l'ordonnance fait foi.
- Les rappels n'arrivent que si les notifications sont autorisées, l'app installée et le téléphone allumé, chargé et connecté. Le mode silencieux, « Ne pas déranger », l'économie d'énergie ou une panne du relais peuvent les retarder ou les bloquer.
- Les données ne sont que sur le téléphone : le désinstaller, effacer les données du navigateur, le perdre ou le casser efface tout, sauf sauvegarde.
- Avec un proche, une prise notée sur l'autre téléphone n'apparaît que quand les deux apps ont été ouvertes en même temps.
- La base des médicaments et la lecture d'ordonnance par un assistant IA peuvent être incomplètes ou se tromper : chaque ligne se vérifie.

La personne reste responsable de ses prises. Dans les limites permises par la loi, l'éditeur ne répond pas d'un oubli, d'un rappel manqué ou en retard, d'une erreur ni d'une perte de données.

## Vie privée

**Aucune donnée de santé ne quitte le téléphone.** Pas de compte, pas d'adresse e-mail, aucun cookie. Seules des statistiques anonymes sont tenues : visites des pages publiques (Umami, auto-hébergé) et totaux par jour des installations et ouvertures de l'app, sans aucun identifiant ([détail et auto-évaluation CNIL](docs/cnil-mesure-audience.md)).

| Où | Ce qui s'y trouve |
|---|---|
| Le téléphone | Médicaments, prises, réglages (IndexedDB) |
| L'hébergement de l'app | Un site statique, qui ne reçoit aucune donnée |
| Le relais de notifications | Une heure d'envoi et un jeton aléatoire par rappel, effacés dès l'envoi. Jamais un nom de médicament. |
| La synchronisation | Directe entre les deux téléphones (WebRTC, chiffrée). Le relais ne fait que les mettre en relation. |

Le détail est dans [docs/fonctionnement.md](docs/fonctionnement.md).

## Démarrer

Prérequis : Node.js 26 et pnpm 12 (`corepack enable` suffit, la version exacte est dans `package.json`).

```bash
git clone https://github.com/Serdjan/Kezart-Memedoc.git memedoc && cd memedoc
pnpm install
pnpm test          # tests unitaires
pnpm e2e           # scénarios Playwright sur ordinateur et téléphone (build compris)
pnpm dev           # http://localhost:3000 (sans service worker ni notifications)
```

Pour tester les notifications et le mode hors ligne, il faut un build et le relais : voir [docs/deploiement.md](docs/deploiement.md#7-développement-local).

## Déployer

L'app est un site statique (image nginx) ; le relais est un petit service Node.js avec une petite base SQLite. Les deux tournent dans Docker. Le guide pas à pas (Coolify, clés VAPID, STUN/TURN, test sur iPhone) est dans [docs/deploiement.md](docs/deploiement.md).

## Documentation

| Document | Pour qui |
|---|---|
| [Guide d'utilisation](docs/guide-utilisateur.md) | Les utilisateurs : installer, ajouter ses médicaments, notifications, partage avec un proche |
| [Fonctionnement technique](docs/fonctionnement.md) | Règles de calcul, rappels, synchronisation, vie privée |
| [Code de l'ordonnance](docs/code-ordonnance.md) | Format du code que l'IA donne et qu'on colle dans l'app |
| [Déploiement](docs/deploiement.md) | Mettre en ligne sa propre instance |
| [Mesure d'audience](docs/cnil-mesure-audience.md) | Ce qui est compté, comment, et l'auto-évaluation CNIL |
| [Scénarios](docs/scenarios.md) | Les parcours vérifiés par Playwright, et leur statut |

## Structure du code

```
src/
  app/                 Next.js (App Router, export statique) et service worker
  components/          Interface
  lib/calcul/          Règles de calcul pures et testées
  lib/rappels/         Planification des rappels et dialogue avec le relais
  lib/sync/            Fusion sans doublon et synchronisation pair-à-pair
  lib/import/          Code de l'ordonnance et codes-barres
  lib/i18n/            Textes de l'interface (français)
relais/                Relais de notifications et de mise en relation (Node.js)
scripts/               Base des médicaments, crédits, image de partage
public/bdpm/           Base des médicaments embarquée
```

Technologies : Next.js 16, React 19, TypeScript 7, Tailwind CSS 4, Motion, Lucide, zod, Serwist, Dexie (IndexedDB), Web Push (VAPID), WebRTC, zxing-wasm, Vitest, Playwright, ESLint. Le build passe par Turbopack, puis `serwist build` produit le service worker.

## Contribuer

Les contributions sont les bienvenues : voir [CONTRIBUTING.md](CONTRIBUTING.md). Pour signaler une faille de sécurité, voir [SECURITY.md](SECURITY.md).

Deux règles ne bougent pas :
1. **Aucune donnée de santé sur un serveur.**
2. **Aucune règle médicale cachée** : les valeurs viennent de l'ordonnance saisie. Seuls des repères publics sourcés (ANSM) servent de garde-fou quand aucun plafond n'est saisi, comme des recommandations que l'ordonnance remplace toujours. Une fonctionnalité qui proposerait une dose ne sera pas acceptée.

## Données et crédits

- Base de données publique des médicaments, ANSM, HAS et CNAM, réutilisée sous [Licence Ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Cette réutilisation n'implique aucune validation de la part de ces organismes. Date de mise à jour : champ `miseAJour` de `public/bdpm/medicaments.json`.
- Polices [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) et [JetBrains Mono](https://www.jetbrains.com/lp/mono/), sous licence SIL Open Font.

## Licence

Code sous licence [AGPL-3.0](LICENSE) : chacun peut utiliser, modifier et redistribuer Mémédoc, à condition de publier ses modifications sous la même licence, y compris pour une version proposée en ligne.
