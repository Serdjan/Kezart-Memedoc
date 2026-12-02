# Contribuer à Mémédoc

Merci de ton intérêt ! Quelques repères pour que ta contribution soit acceptée rapidement.

## Les deux règles du projet

1. **Aucune donnée de santé sur un serveur.** Médicaments, prises et réglages restent sur le téléphone. Une fonctionnalité qui enverrait l'une de ces données à un serveur ne sera pas acceptée.
2. **Aucune règle médicale cachée.** Les intervalles, maximums et plafonds viennent de l'ordonnance saisie par l'utilisateur. Seuls des repères publics sourcés (ANSM) servent de garde-fou quand aucun plafond n'est saisi : ce sont des recommandations, que l'ordonnance remplace toujours. L'app ne propose jamais de dose et n'incite jamais à prendre un médicament.

## Démarrer

```bash
pnpm install
pnpm test
pnpm dev
```

Le relais a ses propres tests : `cd relais && pnpm install && pnpm test`.

## Avant d'ouvrir une pull request

- `pnpm typecheck`, `pnpm lint` (zéro avertissement), `pnpm test` et `pnpm build` passent, ainsi que les scénarios `pnpm e2e` touchés par le changement (le jeu complet se rejoue avant chaque mise en ligne). Les scénarios sont décrits dans [docs/scenarios.md](docs/scenarios.md) : une fonctionnalité nouvelle y ajoute le sien.
- Toute modification des règles de calcul (`src/lib/calcul/`) est accompagnée de tests, y compris les cas limites : minuit, changement d'heure, prise notée après coup.
- Les textes de l'interface sont en français simple, et passent par `src/lib/i18n/` quand c'est possible.
- Les boutons font au moins 48 px de haut et l'interface reste utilisable au lecteur d'écran et avec `prefers-reduced-motion`.
- Aucun secret, aucune donnée personnelle, aucune ordonnance réelle dans le dépôt, y compris dans les captures et les tests.

## Signaler un problème

Ouvre une issue en décrivant le téléphone, le navigateur, et les étapes pour reproduire. N'y joins jamais de vraie ordonnance ni de données personnelles.
