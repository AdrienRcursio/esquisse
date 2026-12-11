# Esquisse

**Esquissez workflows, modèles de données et cartes mentales, puis confiez-les à Claude pour construire la vraie chose.**

Esquisse est un petit éditeur de schémas conçu pour préparer des workflows n8n et des agents IA. Vous dessinez le processus (ou laissez Claude en tracer un premier brouillon à partir d'un transcript de réunion), vous le faites valider par les personnes qui font le travail, puis vous l'exportez sous forme de texte structuré que Claude transforme en workflow ou en agent.

[Essayer en ligne](https://adrienrcursio.github.io/esquisse/) · [Télécharger](https://github.com/AdrienRcursio/esquisse/releases/latest) · [English version](README.md)

![Démonstration d'Esquisse : ajout d'une étape, marquage comme hypothèse, export pour Claude, passage en français](docs/images/demo.gif)

## Pourquoi

- **Un seul fichier, sans installation ni compte.** Esquisse est un fichier HTML unique. Un double-clic suffit : il fonctionne dans le navigateur, même hors ligne. Vos schémas restent sur votre ordinateur.
- **Pensé pour les agents IA.** Les schémas sont du JSON simple. Un agent peut en écrire un, Esquisse place les cases tout seul, et **Exporter › Texte pour Claude** transforme n'importe quel schéma en brief structuré : étapes dans l'ordre, données en entrée et en sortie, modèle de données, hypothèses ouvertes, puis le JSON complet.
- **Pensé pour les ateliers.** Marquez une case comme hypothèse à valider, ajoutez un commentaire qui dit quoi vérifier, et voyez d'un coup d'œil ce qui reste à confirmer.
- **En français et en anglais.** Changez de langue à tout moment avec les boutons FR / EN.

## Ce que l'on peut dessiner

| | |
|---|---|
| **Processus** | débuts, étapes, décisions, fins, avec acteurs, couloirs (groupes) et branches Oui/Non |
| **Modèles de données** | entités avec des champs typés, en cylindre ou en fiche détaillée, reliées par des relations 1-1, 1-N ou N-N |
| **Flux de données** | quelle étape lit ou écrit quels champs de quelle entité |
| **Cartes mentales** | une idée centrale et ses branches, sur autant de niveaux que nécessaire (Tab : branche enfant, Entrée : branche sœur) |
| **Notes** | post-it en dehors du flux |

![L'éditeur avec un processus fictif de relance des factures](docs/images/editor.png)

## Prise en main

1. [Téléchargez](https://github.com/AdrienRcursio/esquisse/releases/latest) `esquisse.html`, ou utilisez la [version en ligne](https://adrienrcursio.github.io/esquisse/).
2. Ouvrez-le dans votre navigateur. Les schémas sont enregistrés automatiquement dans le navigateur.
3. Pour les garder sous forme de fichiers, cliquez sur **Enregistrer** (fichier `.esquisse.json`), ou choisissez un dossier depuis l'écran d'accueil (Chrome ou Edge) : chaque schéma y est alors écrit automatiquement, et Claude peut le lire et le modifier grâce au connecteur ci-dessous. Un dossier synchronisé (OneDrive, Dropbox…) convient très bien.

Essayez avec [`examples/invoice-reminder.esquisse.json`](examples/invoice-reminder.esquisse.json) (**Ouvrir** ou **Importer › Coller un JSON**).

| Action | Comment |
|---|---|
| Créer une case | Choisir un outil à gauche (ou les touches E, D, O, B, M, N, G), puis cliquer sur le canevas |
| Relier deux cases | Tirer depuis un point bleu vers l'autre case |
| Créer une étape reliée | Tirer depuis un point bleu et relâcher dans le vide |
| Modifier un texte | Double-clic sur la case, le lien ou le champ d'une entité |
| Hypothèse, acteur, couleur, champs | Panneau de droite |
| Annuler / rétablir | Ctrl+Z / Ctrl+Y |
| Copier, coller, dupliquer, supprimer | Ctrl+C, Ctrl+V, Ctrl+D, Suppr |

## Avec Claude (connecteur MCP)

Le connecteur permet à Claude de lister, lire, créer et modifier les schémas de votre dossier, par exemple :

- « Lis le transcript de l'atelier d'hier et dessine le processus dans Esquisse. »
- « Lis le schéma *Relance des factures* et monte le workflow n8n correspondant. »
- « Dans ce schéma, ajoute une validation par le responsable avant l'envoi de l'email. »

Un schéma ouvert dans Esquisse se met à jour à l'écran en quelques secondes quand Claude le modifie.

**Installation** (nécessite [Node.js](https://nodejs.org) 20 ou plus récent) : téléchargez `esquisse-mcp.mjs` depuis la [dernière version](https://github.com/AdrienRcursio/esquisse/releases/latest), puis :

- **Claude Code**
  ```bash
  claude mcp add esquisse -s user -e ESQUISSE_DOSSIER="/chemin/vers/vos/schemas" -e ESQUISSE_LANG=fr -- node "/chemin/vers/esquisse-mcp.mjs"
  ```
- **Claude Desktop** : Paramètres › Développeur › Modifier la configuration, puis ajouter dans `mcpServers` :
  ```json
  "esquisse": {
    "command": "node",
    "args": ["/chemin/vers/esquisse-mcp.mjs"],
    "env": { "ESQUISSE_DOSSIER": "/chemin/vers/vos/schemas", "ESQUISSE_LANG": "fr" }
  }
  ```

`ESQUISSE_LANG=fr` donne le texte des schémas en français (par défaut : anglais). Les descriptions des outils sont en anglais ; Claude vous répond dans votre langue.

| Outil | Rôle |
|---|---|
| `aide_format_esquisse` | décrit le format des fichiers |
| `lister_schemas` | liste les schémas du dossier |
| `lire_schema` | lit un schéma, en texte structuré ou en JSON |
| `creer_schema` | crée un schéma (positions facultatives) |
| `modifier_schema` | remplace un schéma par sa version modifiée |

## Format des fichiers

Les schémas sont des fichiers JSON aux clés françaises (`noeuds`, `liens`, `titre`…). Le format complet est décrit (en anglais) dans [docs/FORMAT.md](docs/FORMAT.md).

## Confidentialité

Esquisse n'envoie rien nulle part : ni serveur, ni statistiques, ni compte. La version en ligne est une page statique ; vos schémas restent dans votre navigateur ou dans le dossier que vous choisissez. Le connecteur MCP tourne sur votre ordinateur et ne lit et n'écrit que le dossier que vous lui indiquez.

## Développement

```bash
npm install
npm run dev        # serveur local
npm test           # tests
npm run build      # dist/index.html, un seul fichier
npm run build:mcp  # mcp-dist/esquisse-mcp.mjs, le connecteur
```

- `src/format/` : format, validation, opérations d'édition, mise en page automatique, texte pour Claude (TypeScript pur, sans React)
- `src/editeur/` : le composant React `<EditeurSchema schema onChange theme />`, construit sur [React Flow](https://reactflow.dev)
- `src/app/` : l'application autonome (stockage, fichiers, exports)
- `src/mcp/` : le connecteur MCP
- `src/i18n/` : textes français et anglais (`fr.ts` fait référence ; `en.ts` doit avoir les mêmes clés)

Les tickets et les propositions de modification sont les bienvenus.

**Versions** : pousser un tag `v*` lance `.github/workflows/release.yml`, qui construit et joint `esquisse.html` et `esquisse-mcp.mjs`. Méthode manuelle : `npm run build` et `npm run build:mcp`, puis copier `dist/index.html` en `esquisse.html`, `dist/licenses.md` en `licenses-app.md` et `mcp-dist/licenses.md` en `licenses-mcp.md`, et lancer `gh release create vX.Y.Z esquisse.html mcp-dist/esquisse-mcp.mjs licenses-app.md licenses-mcp.md`. La démo en ligne est republiée à chaque push sur `main`.

## Licence

[MIT](LICENSE). Les fichiers de chaque version contiennent les licences des bibliothèques incluses (`licenses-app.md`, `licenses-mcp.md`).

---

Réalisé par Adrien Reymond, [Cursio](https://cursio.fr).
