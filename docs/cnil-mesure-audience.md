# Mesure d'audience sans consentement : auto-évaluation CNIL

Ce document suit le modèle de l'[outil d'auto-évaluation de la CNIL](https://cnil.fr/sites/default/files/2025-07/outil_d_auto-evaluation_mesure_d_audience.pdf) (juillet 2025) et la page [« Cookies : solutions pour les outils de mesure d'audience »](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies-solutions-pour-les-outils-de-mesure-daudience). Il se relit à chaque changement de la mesure, et au moins une fois par an (la CNIL demande un réexamen périodique).

> D'après notre auto-évaluation, la mesure d'audience de Mémédoc, faite avec Umami auto-hébergé et avec les compteurs anonymes du serveur de rappels, est conforme aux critères établis par la CNIL pour l'exemption de consentement, si elle est configurée comme décrit ici.

La CNIL ne certifie aucune solution : on ne dit jamais « validé » ou « certifié par la CNIL », et on n'utilise pas son logo.

## Deux mesures, une seule finalité

| | Pages publiques (memedoc.fr) | App installée |
| --- | --- | --- |
| Outil | Umami, logiciel libre (MIT), installé sur notre serveur | Compteurs du serveur de rappels (`relais/compteurs.mjs`) |
| Ce qui part | Page vue (adresse sans paramètres), clic sur « Installer », provenance réduite au domaine, type d'appareil, navigateur, système, langue, pays et ville | Au plus une fois par jour : `{ jour: true }`, et `semaine`, `mois`, `installation` la première fois. Rien d'autre |
| Ce qui reste | Événements agrégés par Umami, sans adresse IP | Totaux par jour : date, nom du compteur, nombre |
| Identifiant | Empreinte calculée par Umami (site + IP + navigateur + sel), jamais stockée en clair, sel renouvelé chaque jour | Aucun |
| Dépôt sur l'appareil | Rien, sauf le choix de refus | Dernière journée, semaine et mois comptés, dans la base locale de l'app |

L'app installée n'envoie rien à Umami : ses adresses peuvent contenir le nom d'un médicament (`?med=`). Le composant `MesureAudience` ne se charge que sur les pages publiques, et `nettoyerEnvoi` retire de toute façon paramètres et fragment.

**Finalité unique** : savoir combien de personnes visitent le site, installent et utilisent l'app (mesure d'audience, analyse des contenus consultés). Pas de publicité, pas de mesure de campagne, pas de cohorte, pas de contenu différencié selon le visiteur.

## Grille de la CNIL

| Objectif | Critère | Mesure recommandée | Chez Mémédoc | Respecté |
| --- | --- | --- | --- | --- |
| Finalité unique : la mesure d'audience | Instructions pour désactiver toute fonction hors cadre | — | Ce document, section « Réglages Umami ». Aucun autre outil branché | Oui |
| | Données minimisées | En-têtes HTTP réduits (version majeure) ; au plus trois types d'événements : page vue, utilisation d'une fonction, temps de chargement ou de lecture | Umami ne garde que le nom du navigateur et du système, sans version fine ; la taille d'écran est retirée avant l'envoi (`nettoyerEnvoi`). Deux types d'événements : page vue et clic « Installer ». Compteurs de l'app : quatre « vrai », sans aucun champ libre (le relais refuse tout le reste) | Oui |
| Service rendu en sous-traitance | Accord de traitement (DPA) art. 28 RGPD | — | Sans objet pour Mémédoc : l'éditeur héberge lui-même Umami et le relais, il n'y a pas de prestataire. Pour un site client de Kézart sur la même installation, Kézart devient sous-traitant : clause art. 28 dans le contrat du client | Oui |
| | Pas de mise en commun des données brutes de plusieurs clients | — | Un site Umami par projet ; l'empreinte inclut l'identifiant du site | Oui |
| | Pas de réutilisation pour le compte du prestataire | — | Aucune : logiciel auto-hébergé, sans envoi à l'éditeur d'Umami (télémétrie désactivée, `DISABLE_TELEMETRY=1`) | Oui |
| | Point de contact pour les questions | — | contact@memedoc.fr, indiqué dans les mentions légales | Oui |
| Pas de suivi de la personne hors du site | Aucun import de données externes | Pas d'identifiant client, d'UTM ni d'identifiant de campagne ; provenance limitée au domaine ; aucune intégration tierce | `data-exclude-search` et `data-exclude-hash` ; `nettoyerEnvoi` réduit la provenance à `https://domaine/` ; `umami.identify` n'est jamais appelé | Oui |
| | Aucun identifiant qui suit à travers plusieurs domaines | Cookie interne ; IP ramenée à la ville puis tronquée ; empreinte avec une composante propre au site et une composante temporelle | Aucun cookie. Umami n'enregistre pas l'adresse IP (seulement pays, région, ville) ; l'empreinte inclut l'identifiant du site et un sel renouvelé chaque jour (`SALT_ROTATION=day`). Compteurs de l'app : aucun identifiant | Oui |
| | Aucun marquage qui récupère des informations personnelles | Formulaires exclus | Aucun formulaire mesuré | Oui |
| | Pas de mesure de couverture (« reach ») unifiée | Outils de reach désactivés | Umami n'en a pas | Oui |
| Données statistiques anonymes uniquement | Rapports et exports anonymes | Agrégation à la dizaine, ou analyse qui justifie l'anonymat | **Écart assumé, voir plus bas** : Umami affiche des nombres exacts. Les compteurs de l'app sont des totaux sans aucun critère de sélection | Oui, avec l'analyse ci-dessous |
| | Anonymat quels que soient les filtres choisis | Une combinaison de critères ne doit pas isoler un utilisateur | **Écart assumé, voir plus bas** | Oui, avec l'analyse ci-dessous |
| | Aucun suivi de la navigation d'un utilisateur unique | Pas de rejeu de session | Pas de rejeu de session. **Écart assumé** : la vue « Sessions » d'Umami regroupe les pages vues d'une même empreinte, pendant une journée au plus | Oui, avec l'analyse ci-dessous |
| Droit d'opposition | Modalité d'opposition | Bouton ou lien dans la politique de confidentialité | Bouton « Ne plus compter mes visites » dans la page Confidentialité ; bouton « Ne plus compter ce téléphone » dans le même texte de confidentialité, vu depuis Réglages de l'app. Les compteurs de l'app ne traitent aucune donnée personnelle (voir plus bas), donc la grille n'exige pas d'opposition pour eux : ce bouton est gardé par prudence, sans case visible dans les réglages (choix de Serdjan, 29/11/2026) | Oui |
| | Refus pris en compte dans la durée | Cookie d'opposition ou liste d'empreintes refusées | Le refus est gardé dans le navigateur (`umami.disabled`, lu par Umami avant tout envoi) et dans les réglages de l'app | Oui |

### Durées

- Durée de vie de ce qui est déposé sur l'appareil : rien pour Umami ; pour l'app, trois dates remplacées à chaque période, effacées avec l'app.
- Conservation : 25 mois au plus pour Umami (purge mensuelle, voir `docs/deploiement.md`). Les totaux par jour du relais ne se rapportent à personne : ils sont gardés pour suivre l'usage dans le temps.

### Analyse des écarts

La CNIL recommande d'arrondir à la dizaine, sauf si une analyse justifie l'anonymat. Notre analyse :

1. **Ce que contient la base Umami.** Ni adresse IP, ni cookie, ni identifiant d'utilisateur, ni contenu saisi. L'empreinte est un hachage qui mélange un sel renouvelé chaque jour : le lendemain, la même personne a une autre empreinte, et le sel de la veille n'est plus connu.
2. **Ce que montrent les pages mesurées.** Cinq pages publiques et identiques pour tous (accueil, questions fréquentes, à propos, confidentialité, mentions). Aucune ne contient d'information propre au visiteur ni à sa santé : l'app, elle, n'est pas mesurée.
3. **Ce que l'on pourrait isoler.** En croisant ville, navigateur et jour, une ligne peut correspondre à une seule visite. Elle dit seulement « quelqu'un à Meaux, sous Firefox, a lu la FAQ ce jour-là ». Sans IP ni identifiant, et sans autre donnée à recouper, cela ne permet pas d'identifier une personne.
4. **Qui y a accès.** Seul l'éditeur, par un compte Umami protégé. Aucune donnée n'est transmise à un tiers ni rendue publique ; les chiffres publiés ou envoyés à un partenaire sont des totaux, arrondis à la dizaine.

## Réglages Umami à garder

À vérifier à chaque mise à jour d'Umami :

- Variables du conteneur : `SALT_ROTATION=day`, `DISABLE_TELEMETRY=1`, `APP_SECRET` unique (jamais dans le dépôt).
- Script appelé par `src/components/public/MesureAudience.tsx` avec `data-exclude-search`, `data-exclude-hash`, `data-do-not-track` et `data-before-send` (`nettoyerEnvoi`).
- Ne pas activer : identification de visiteurs (`identify`, Distinct IDs), suivi d'erreurs, enregistrement de session (le réglage « recorder » du site reste désactivé), intégrations, pixels ou liens suivis.
- Purge des données de plus de 25 mois chaque mois.
- Le serveur est hébergé dans l'Union européenne (à confirmer pour le VPS Hostinger) et les données ne sortent pas de l'UE.

## Information des personnes

La page Confidentialité (`TexteDonnees`, rubrique « Statistiques anonymes ») dit ce qui est compté, par quel outil, ce qui est gardé et combien de temps, et donne le moyen de refuser. Le pied des pages publiques dit « Aucun cookie, des statistiques anonymes ».
