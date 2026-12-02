# Code de l'ordonnance (format v1)

L'IA que la personne choisit (ChatGPT, Claude, Gemini, Mistral…), dans son propre compte, lit la photo de l'ordonnance et donne un **code** à copier. Collé dans Mémédoc (Mes rappels, Médicaments, « Lire l'ordonnance avec une IA », champ « Colle le code de l'IA »), il ouvre aussitôt un écran de vérification ; le bouton « Importer le code » fait de même.

Un code plutôt qu'un lien (décision 69) : l'app installée ne voit pas un lien ouvert dans le navigateur, et une IA qui écrit un lien cliquable fait ouvrir une page qui ne mène à rien.

## Format

```
MEMEDOC1-<données>
```

Le préfixe se lit sans tenir compte des majuscules ; le chiffre est la version. Le code ne contient ni point, ni « : », ni « # », ni « http » : rien qu'une IA ou une app de discussion puisse prendre pour une adresse et rendre cliquable. Le code est trouvé dans le texte collé même si la personne a copié toute la réponse de l'IA.

`<données>` est un objet JSON, encodé en UTF-8 puis en **base64url** (alphabet `A-Z a-z 0-9 - _`, sans `=` final ; le base64 classique, avec `+ / =`, est lu aussi) :

```json
{
  "medicaments": [
    {
      "nom": "Lamaline",
      "dose": "1 gélule",
      "intervalleH": 6,
      "max24h": 3,
      "substances": [{ "nom": "Paracétamol", "mg": 300 }],
      "consignes": "Pendant un repas",
      "fin": "2026-12-27"
    }
  ]
}
```

| Champ | Type | Obligatoire | Limites |
|---|---|---|---|
| `nom` | texte | oui | 120 caractères ; une ligne sans nom est ignorée |
| `dose` | texte | non | 120 caractères |
| `intervalleH` | nombre ou `null` | non | 0 à 72 heures ; décimales permises |
| `max24h` | entier ou `null` | non | 0 à 48 |
| `substances` | liste de `{ nom, mg }` | non | 10 au plus ; `mg` > 0 ou `null` |
| `consignes` | texte | non | 500 caractères |
| `jours` | entier de 1 à 3650 ou `null` | non | durée du traitement en jours (« pendant 7 jours ») |
| `fin` | `AAAA-MM-JJ` ou `null` | non | date de fin du traitement, si elle est écrite |
| `repere` | `{ intervalleH, source }` ou `null` | non | intervalle de la notice officielle quand l'ordonnance n'en écrit pas ; gardé seulement si `source` est en https sur un site `.gouv.fr` ou `ansm.sante.fr` (décision 43) |

Au plus 20 médicaments par code. Une valeur absente, invalide ou hors limites devient `null` : elle n'est jamais remplacée par une valeur par défaut.

## Garanties

- **Le code ne quitte pas le téléphone** : il est collé dans l'app et lu sur place, aucun serveur ne le reçoit.
- **Rien n'est enregistré automatiquement.** L'app affiche un écran de vérification ligne par ligne. L'utilisateur doit saisir ou confirmer l'intervalle et le maximum, puis cocher « J'ai vérifié cette ligne sur l'ordonnance ».
- Un code d'une version future (`MEMEDOC2-`…) affiche un message demandant de mettre l'app à jour ; un code abîmé demande de le faire refaire par l'IA.

## Texte pour l'IA

L'app fournit un texte prêt à copier (« Copier le texte pour l'IA »). Il demande à l'IA de recopier l'ordonnance **sans rien ajouter ni deviner**, de laisser `null` toute valeur non écrite ou illisible, d'écrire « Copie ce code dans Mémédoc : » puis le code seul dans un bloc de code, sans « http », « www », « # » ni adresse de site, jamais comme un lien, et enfin de lister en clair ce qu'elle a lu et ce qui était douteux. Le texte de référence est la fonction `texteAssistant()` dans `src/lib/import/ordonnance.ts`.

## Construire un code en JavaScript

```js
const donnees = { medicaments: [{ nom: "Lamaline", dose: "1 gélule", intervalleH: 6, max24h: 3 }] };
const octets = new TextEncoder().encode(JSON.stringify(donnees));
const b64url = btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const code = `MEMEDOC1-${b64url}`;
```
