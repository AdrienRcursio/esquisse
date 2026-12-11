// Description du format, renvoyée à Claude par l'outil aide_format_esquisse (en anglais ; les clés du format restent en français).
export const AIDE_FORMAT = `# Esquisse diagram format (version 1)

Keys and values are in French (that is the file format); their meaning is given in brackets.

JSON object: { "format": "esquisse", "version": 1, "titre": "..." [title], "description": "...", "noeuds": [...] [nodes], "liens": [...] [links] }

## Nodes ("noeuds", the boxes)
Fields: id (unique, short), type, texte [text]; optional: acteur [actor], statut [status], commentaire [comment], couleur [color], parent, position {x,y}, taille [size] {l,h}.
- type: "debut" [start], "fin" [end], "etape" [step], "decision", "note", "groupe" [group / lane], "entite" [data entity], "idee" [mind map central idea], "branche" [mind map branch]
- statut (hypothesis): "a-valider" [to validate], "validee" [validated], "rejetee" [rejected]
- couleur: "gris" [grey], "bleu" [blue], "vert" [green], "jaune" [yellow], "rouge" [red], "violet" [purple]
- parent: id of a "groupe" (one level of groups only)
- Do not give positions: the tool places the boxes.

Data entity ("entite"): "champs" [fields]: [{ "nom" [name]: "...", "type": "texte|nombre|montant|date|booleen|liste|reference|fichier" [text|number|amount|date|boolean|list|reference|file], "description": "..." }], "affichage" [display]: "cylindre" [cylinder] or "detail".

## Links ("liens")
Fields: id, de [from], vers [to]; optional: texte (e.g. "Yes", "No"), nature [kind].
- no nature = "flux" [flow]: between debut, fin, etape, decision.
- "relation" [relationship]: between two entities, with "cardinalite": "1-1" | "1-N" | "N-N".
- "donnees" [data]: between an entity and an etape/decision, with "sens" [direction]: "lecture" [read] (de = entity, vers = task) or "ecriture" [write] (de = task, vers = entity), and "champs": [names of the fields involved] (missing = all).
- "branche" (mind map): vers = a "branche" node; de = any node except a group. A branch has a single parent.

## Good practice
- A process draft: one "debut", "etape" boxes phrased as actions, "decision" boxes phrased as questions with "Yes"/"No" links, one or more "fin".
- Put "statut": "a-valider" on what is still a hypothesis to confirm in a workshop, with a "commentaire" saying what to check.
- Give the "acteur" of each step when known.
- Write the texts in the user's language.
- To edit: lire_schema (forme "json"), change the JSON keeping the existing ids, then modifier_schema with the complete diagram.
`
