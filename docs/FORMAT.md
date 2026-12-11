# Esquisse file format (version 1)

An Esquisse diagram is a JSON file, usually saved as `<title>.esquisse.json`. It is the contract between the editor and AI agents: an agent can write one, Esquisse opens it, and the other way round.

**Keys and values are in French.** That is the file format, in every interface language: a diagram written in English or French opens the same way. This page gives the meaning of each key and value.

## Minimal example

```json
{
  "format": "esquisse",
  "version": 1,
  "titre": "Order handling",
  "noeuds": [
    { "id": "n1", "type": "debut", "texte": "Order received" },
    { "id": "n2", "type": "etape", "texte": "Check stock", "acteur": "Sales" },
    { "id": "n3", "type": "decision", "texte": "In stock?" },
    { "id": "n4", "type": "fin", "texte": "Order shipped" }
  ],
  "liens": [
    { "id": "l1", "de": "n1", "vers": "n2" },
    { "id": "l2", "de": "n2", "vers": "n3" },
    { "id": "l3", "de": "n3", "vers": "n4", "texte": "Yes" }
  ]
}
```

A complete example is in [`examples/invoice-reminder.esquisse.json`](../examples/invoice-reminder.esquisse.json).

## Diagram

| Key | Meaning | Required |
|---|---|---|
| `format` | always `"esquisse"` | yes |
| `version` | always `1` | yes |
| `titre` | title | yes |
| `description` | free text | no |
| `noeuds` | nodes (boxes), a list | yes |
| `liens` | links (arrows), a list | yes |

## Nodes (`noeuds`)

| Key | Meaning | Required |
|---|---|---|
| `id` | unique identifier, short | yes |
| `type` | kind of box, see below | yes |
| `texte` | text shown in the box | yes |
| `acteur` | actor: who does the step | no |
| `statut` | hypothesis status: `a-valider` (to validate), `validee` (validated), `rejetee` (rejected) | no |
| `commentaire` | comment, e.g. what to check in a workshop | no |
| `couleur` | color: `gris` (grey), `bleu` (blue), `vert` (green), `jaune` (yellow), `rouge` (red), `violet` (purple) | no |
| `parent` | `id` of the group (lane) the box belongs to | no |
| `position` | `{ "x": …, "y": … }`, absolute, in pixels | no |
| `taille` | size, `{ "l": width, "h": height }` | no |

Node types:

| `type` | Meaning |
|---|---|
| `debut` | start (rounded box) |
| `fin` | end (rounded box) |
| `etape` | step (rectangle) |
| `decision` | decision (diamond) |
| `note` | sticky note, outside the flow |
| `groupe` | group or lane: a frame around boxes that point to it with `parent`; one level only, no link starts or ends on a group |
| `entite` | data entity, see below |
| `idee` | central idea of a mind map |
| `branche` | mind map branch |

**Positions are optional.** Missing positions are computed by the automatic layout, so an agent never has to calculate coordinates. If only some boxes have one, only the others are placed.

### Data entities (`entite`)

```json
{ "id": "e1", "type": "entite", "texte": "Invoice", "affichage": "cylindre",
  "champs": [
    { "nom": "number", "type": "texte", "description": "Unique number" },
    { "nom": "amount", "type": "montant" }
  ] }
```

- `champs` (fields): ordered list. `nom` (name) is required and unique within the entity; `type` and `description` are optional.
- Field types: `texte` (text), `nombre` (number), `montant` (amount), `date`, `booleen` (boolean), `liste` (list), `reference`, `fichier` (file).
- `affichage` (display): `cylindre` (cylinder, name only) or `detail` (name and fields).

## Links (`liens`)

| Key | Meaning | Required |
|---|---|---|
| `id` | unique identifier | yes |
| `de` | `id` of the start node (“from”) | yes |
| `vers` | `id` of the end node (“to”) | yes |
| `texte` | label, e.g. `"Yes"` / `"No"` after a decision | no |
| `nature` | kind of link, see below; missing means `flux` | no |
| `cardinalite` | for a `relation`: `1-1`, `1-N` or `N-N` | depends |
| `sens` | for `donnees`: `lecture` (read) or `ecriture` (write) | depends |
| `champs` | for `donnees`: names of the fields involved; missing means all | no |
| `cote_de`, `cote_vers` | side where the arrow is attached: `haut` (top), `bas` (bottom), `gauche` (left), `droite` (right) | no |

Link kinds and the boxes they may join:

| `nature` | Meaning | Allowed |
|---|---|---|
| `flux` (default) | process flow | between `debut`, `fin`, `etape`, `decision` |
| `relation` | relationship between entities | between two `entite`, with `cardinalite` |
| `donnees` | data read or written by a task | `lecture`: from an `entite` to an `etape` or `decision`; `ecriture`: from an `etape` or `decision` to an `entite`. Listed `champs` must exist in the entity |
| `branche` | mind map branch | ends on a `branche`; starts on any node except a group. A branch has one parent; cycles are rejected |

## Validation

An invalid file is rejected as a whole, with a list of errors that name each faulty element (unknown type, link to an unknown node, link between incompatible boxes, duplicate id…). Nothing is half-imported.

Unknown keys are ignored on screen but kept when the diagram is saved, so newer or richer files stay compatible.

## Text for Claude

**Export › Text for Claude** (or the `lire_schema` tool of the MCP connector) turns a diagram into structured Markdown: steps in flow order with their data in and out, boxes outside the flow, data model, mind maps, notes, hypotheses, then the full JSON. The headings follow the interface language (in the connector: English, or French with `ESQUISSE_LANG=fr`).
