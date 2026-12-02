# Déployer Mémédoc sur Coolify

Trois services, tous sur ton serveur Coolify. Aucun ne stocke de donnée de santé.

| Service | Rôle | Ce qu'il voit |
|---|---|---|
| **app** (`Dockerfile` à la racine) | Site statique servi par nginx | Rien : les données restent dans le téléphone |
| **relais** (`relais/Dockerfile`) | Rappels Web Push + mise en relation des téléphones | Un abonnement push, une heure, un jeton au hasard (effacé à l'envoi) ; des adresses réseau le temps d'une mise en relation |
| **coturn** (image `coturn/coturn`) | STUN/TURN pour la synchronisation entre deux réseaux différents | Des paquets chiffrés qu'il ne peut pas lire |

Il te faut deux sous-domaines en HTTPS (obligatoire pour une PWA et pour les notifications), par exemple :
- `prises.tondomaine.fr` pour l'app,
- `relais.tondomaine.fr` pour le relais,
- et un nom pour coturn, par exemple `turn.tondomaine.fr` (ports UDP/TCP, pas de HTTPS).

## 1. Générer les clés VAPID (une seule fois)

Les clés VAPID identifient ton serveur auprès d'Apple, Google et Mozilla pour envoyer les notifications.

```bash
cd relais
pnpm install
pnpm vapid
```

La commande affiche deux lignes `VAPID_PUBLIC_KEY=…` et `VAPID_PRIVATE_KEY=…`. Garde la clé privée secrète (seulement dans les variables d'environnement Coolify, jamais dans le dépôt). Si tu la changes plus tard, chaque téléphone devra réactiver les notifications.

## 2. Le relais

Dans Coolify : **New Resource → Application → ton dépôt GitHub**, Build Pack **Dockerfile**, Base Directory **`/relais`**.

- Domaine : `https://relais.tondomaine.fr`, port exposé **8787**.
- Variables d'environnement :
  - `VAPID_PUBLIC_KEY` et `VAPID_PRIVATE_KEY` : celles de l'étape 1.
  - `VAPID_SUBJECT` : `mailto:` suivi d'une adresse de contact (exigé par Apple et Google).
  - `APP_ORIGIN` : `https://prises.tondomaine.fr` (seule cette adresse pourra appeler le relais).
  - Facultatifs : `FUSEAU` (fuseau des totaux par jour, `Europe/Paris` par défaut) et `ADMIN_ORIGINE` (adresse de la page `/stats`, par défaut `APP_ORIGIN`). Ne règle jamais `CODE_INSCRIPTION_TEST` en production : il sert aux scénarios.
- Stockage persistant : un volume Docker monté sur **`/data`** (la petite base des rappels en attente survit ainsi aux redémarrages). Choisis un volume, pas un dossier du serveur : le relais tourne sous l'utilisateur `node` et doit pouvoir y écrire.
- Pas de tâche planifiée à créer : le relais vérifie lui-même toutes les 20 secondes les rappels à envoyer.
- Vérifie : `https://relais.tondomaine.fr/sante` doit répondre `ok`.
- Dans les réglages du proxy de Coolify, désactive si possible les journaux d'accès pour ce service.
- Statistiques : ouvre `https://prises.tondomaine.fr/stats`. Tant qu'aucune passkey n'existe, le relais écrit dans son journal (Coolify, onglet **Logs**) une ligne « Code d'inscription, valable une heure : XXXX-XXXX-XXXX ». Recopie ce code sur la page, donne un nom à ta passkey, valide avec Face ID ou ton empreinte. Ensuite, la connexion se fait par passkey seule ; ajoute une passkey de secours (un second appareil) depuis la page. Si tu retires la dernière, un nouveau code apparaît dans le journal.

## 3. coturn (pour la synchronisation entre deux réseaux)

Sans lui, la synchronisation ne marche que si les deux téléphones sont sur le même Wi-Fi.

Dans Coolify : **New Resource → Docker Compose**, avec :

```yaml
services:
  coturn:
    image: coturn/coturn:4.19.1-alpine
    network_mode: host
    restart: unless-stopped
    command:
      - -n
      - --log-file=stdout
      - --no-cli
      - --realm=turn.tondomaine.fr
      - --use-auth-secret
      - --static-auth-secret=${TURN_SECRET}
      - --listening-port=3478
      - --min-port=49160
      - --max-port=49200
      - --no-multicast-peers
      - --denied-peer-ip=10.0.0.0-10.255.255.255
      - --denied-peer-ip=172.16.0.0-172.31.255.255
      - --denied-peer-ip=192.168.0.0-192.168.255.255
```

Ouvre dans le pare-feu du serveur : **3478 UDP et TCP**, et **49160-49200 UDP**.

Pour une première version, tu peux utiliser coturn seulement comme STUN (sans mot de passe) : remplace les lignes `--use-auth-secret` et `--static-auth-secret`, ainsi que `--min-port` et `--max-port`, par `--stun-only`, et n'ouvre que le port 3478.

Plus simple encore, sans rien installer ni ouvrir : un STUN public, par exemple `[{"urls":"stun:stun.cloudflare.com:3478"}]`. C'est le choix de memedoc.fr. Ce serveur voit l'adresse IP des téléphones au moment d'une synchronisation, et la page de confidentialité de l'app le nomme d'elle-même. Le TURN complet, avec des identifiants temporaires, est une amélioration à prévoir ensuite.

## 4. L'app

Dans Coolify : **New Resource → Application → ton dépôt GitHub**, Build Pack **Dockerfile**, Base Directory **`/`**.

- Domaine : `https://prises.tondomaine.fr`, port exposé **80**.
- Variables **de build** (« Build Variable » cochée, car elles sont intégrées au site) :
  - `NEXT_PUBLIC_RELAIS_URL` = `https://relais.tondomaine.fr`
  - `NEXT_PUBLIC_ICE_SERVERS` = `[{"urls":"stun:turn.tondomaine.fr:3478"}]`
  - `NEXT_PUBLIC_EDITEUR_NOM`, `NEXT_PUBLIC_EDITEUR_ADRESSE`, `NEXT_PUBLIC_EDITEUR_CONTACT` et `NEXT_PUBLIC_HEBERGEUR` : les mentions légales affichées dans **Réglages → Mentions légales** (obligatoires en France pour un service en ligne). Tant qu'elles sont vides, l'app l'indique.
  - Facultatifs : `NEXT_PUBLIC_EDITEUR_SIRET` (pour une société ou une micro-entreprise ; la ligne n'apparaît pas s'il est vide) et `NEXT_PUBLIC_EDITEUR_DIRECTEUR` (directeur de la publication, sinon l'éditeur), avec `NEXT_PUBLIC_EDITEUR_DIRECTEUR_URL` pour son site en `https://` (le nom devient un lien).
  - Exemple d'hébergeur pour un serveur chez Hostinger : `Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Chypre, www.hostinger.fr`.
  - Facultatifs, pour la mesure d'audience des pages publiques : `NEXT_PUBLIC_UMAMI_SCRIPT` (par exemple `https://stats.tondomaine.fr/script.js`, voir 4 bis) et `NEXT_PUBLIC_UMAMI_SITE` (identifiant du site dans Umami). Vides : aucune mesure.
- Le build lance les tests : s'ils échouent, rien n'est déployé.

## 4 bis. Umami, la mesure d'audience sans cookie (facultatif)

Sans Umami, aucune mesure : laisse vides `NEXT_PUBLIC_UMAMI_SCRIPT` et `NEXT_PUBLIC_UMAMI_SITE`. Pour l'ajouter, installe Umami dans Coolify (image `ghcr.io/umami-software/umami`, base PostgreSQL) sur un sous-domaine, par exemple `https://stats.tondomaine.fr`.

- Variables du conteneur umami, en plus de celles de Coolify : `SALT_ROTATION=day` et `DISABLE_TELEMETRY=1` (voir `docs/cnil-mesure-audience.md`).
- Si ton DNS passe par Cloudflare, laisse l'enregistrement de ce sous-domaine en « DNS only » (nuage gris), pour que Coolify obtienne le certificat.
- Première connexion : Umami crée le compte `admin` / `umami`. Change ce mot de passe tout de suite, avant de partager l'adresse.
- Ajoute le site (« Websites », nom et domaine de ton app) : son identifiant va dans `NEXT_PUBLIC_UMAMI_SITE`.
- Purge des données de plus de 25 mois, en tâche planifiée Coolify sur le conteneur postgresql, chaque mois (`0 4 1 * *`) :

  ```bash
  psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "DELETE FROM event_data WHERE created_at < now() - interval '25 months'; DELETE FROM session_data WHERE created_at < now() - interval '25 months'; DELETE FROM website_event WHERE created_at < now() - interval '25 months'; DELETE FROM session s WHERE s.created_at < now() - interval '25 months' AND NOT EXISTS (SELECT 1 FROM website_event e WHERE e.session_id = s.session_id);"
  ```

## 5. Mettre à jour la base des médicaments

La base publique (BDPM) est mise à jour régulièrement par l'ANSM. Mémédoc la télécharge à chaque construction de l'image : chaque déploiement embarque donc la base du jour. Si le téléchargement échoue, la version du dépôt sert.

Pour qu'elle se rafraîchisse aussi sans nouveau code, le workflow GitHub `Base des médicaments` redéploie l'app sans cache chaque lundi à 3 h (UTC). Il lui faut trois secrets dans GitHub (Settings, Secrets and variables, Actions) :

- `COOLIFY_URL` : l'adresse de Coolify, sans barre finale ;
- `COOLIFY_TOKEN` : un jeton Coolify limité au déploiement (Keys & Tokens, permission « deploy » seulement) ;
- `COOLIFY_APP_UUID` : l'identifiant de la ressource de l'app dans Coolify.

Le workflow peut aussi se lancer à la main (Actions, Base des médicaments, Run workflow). Pour mettre à jour la copie du dépôt :

```bash
pnpm bdpm            # télécharge et reconstruit public/bdpm/medicaments.json
```

## 6. Tester les notifications sur ton iPhone

Il faut iOS 16.4 ou plus récent.

1. Ouvre `https://prises.tondomaine.fr` dans **Safari** (pas Chrome : sur iPhone, seul Safari sait installer une web app).
2. Bouton **Partager** → **Sur l'écran d'accueil** → **Ajouter**.
3. Ferme Safari, ouvre **Mémédoc** depuis l'icône.
4. Accepte l'avertissement, ajoute un médicament de test, par exemple « Test » avec un intervalle de **0,05 h** (3 minutes) et un maximum de 0.
5. **Réglages → Activer les notifications**, et accepte la demande d'iOS.
6. Dans les réglages des heures de silence, décoche « Heures de silence la nuit » si tu testes le soir.
7. Sur la carte « Test », appuie sur **J'ai pris maintenant**, puis verrouille le téléphone.
8. Environ 3 minutes plus tard (jusqu'à 20 secondes de plus), une notification intitulée « Test » doit arriver (« D’après tes réglages, une nouvelle prise est possible… »).
9. Supprime le médicament de test ensuite.

Si rien n'arrive :
- **Réglages iOS → Notifications → Mémédoc** : vérifie que les notifications sont autorisées et que le mode Concentration ne les bloque pas.
- `https://relais.tondomaine.fr/sante` répond-il `ok` ? Les journaux du relais dans Coolify affichent-ils une erreur ?
- L'app a-t-elle bien été ouverte depuis l'icône de l'écran d'accueil (et non dans Safari) ?

Sur iPhone, les boutons « J'ai pris » et « Plus tard » n'apparaissent pas dans la notification (limite d'iOS) : un appui ouvre l'app sur le médicament. Sur Android, les deux boutons sont présents.

## 7. Développement local

```bash
pnpm install
pnpm test                # tests Vitest (calcul, fusion, rappels, liens, codes-barres)
cd relais && pnpm install && pnpm test && cd ..

# Relais local
cd relais && eval "$(pnpm -s vapid | sed 's/^/export /')" && APP_ORIGIN=http://localhost:3000 pnpm start
# App (autre terminal)
NEXT_PUBLIC_RELAIS_URL=http://localhost:8787 pnpm build && pnpm dlx serve out -l 3000
```

En développement (`pnpm dev`), le service worker est désactivé : les notifications ne fonctionnent qu'avec un build.
