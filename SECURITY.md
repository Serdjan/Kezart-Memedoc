# Sécurité

## Signaler une faille

Merci de **ne pas ouvrir d'issue publique** pour une faille de sécurité. Utilise la fonction « Report a vulnerability » de l'onglet Security du dépôt GitHub (signalement privé). Nous répondons dès que possible et te tiendrons informé de la correction.

## Ce qui nous intéresse particulièrement

- Toute fuite de données de santé hors du téléphone (relais, service worker, export, synchronisation).
- Le contournement de la preuve HMAC de la synchronisation pair-à-pair.
- L'injection de données via un code d'ordonnance collé ou un fichier de sauvegarde.
- Les abus du relais (envoi de notifications à un tiers, saturation).

## Secrets

Les clés VAPID privées et le secret TURN ne doivent jamais être publiés. Ils se configurent par variables d'environnement (voir `relais/.env.example`).
