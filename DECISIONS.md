# Journal des décisions

À lire avant de reprendre un sujet. Ajouter chaque arbitrage en haut de la liste.

## 11/12/2026 · Interface bilingue et publication

- **Décision :** interface, texte pour Claude et connecteur en français et en anglais, avec un dictionnaire maison (`src/i18n/`) ; le format JSON, les noms dans le code et les noms des outils MCP restent en français. Publication en open source sous licence MIT.
- **Raison :** deux publics, francophone et international. Écartés : react-i18next (environ 40 Ko et deux dépendances pour quelques centaines de textes) et deux versions séparées (pas de changement de langue dans l'application).

## 02/12/2026 · Flèches réparties sur les côtés des cases

- **Décision :** quand plusieurs flèches de flux partagent un côté d'une case, leurs points d'attache sont répartis le long du côté (22 px d'écart au plus), triés selon la position de l'autre case ; sur un losange ou un cercle, le point suit le contour. Le format JSON ne change pas.
- **Raison :** toutes les flèches partaient du milieu du côté ; un aller et son retour (par exemple vers le client puis retour) se superposaient sur toute leur longueur. Sur un schéma réel, les superpositions passent de 46 à 0. Écarté : un routage automatique des flèches (plus lourd, moins prévisible pour l'utilisateur).

## 27/11/2026 · Groupes et déplacement de la vue

- **Décision :** un groupe ne se saisit (sélection, déplacement) que par son bandeau de titre ; glisser dans son fond déplace la vue.
- **Raison :** zoomé dans un couloir, le groupe remplit l'écran et capturait tout glisser, ce qui obligeait à dézoomer pour se déplacer. Écarté : un verrou par groupe (un réglage de plus à gérer).

## 23/11/2026 · Connecteur Claude

- **Décision :** dossier de fichiers `.esquisse.json`, de préférence synchronisé (source de vérité) et connecteur MCP local (stdio) pour Claude Code et Claude Desktop ; Esquisse relit le fichier ouvert toutes les 1,5 s.
- **Raison :** couvre les trois usages (brouillon depuis un transcript, lecture pour monter un workflow n8n, modification en direct) là où l'auteur travaille, gratuitement, sans rien exposer sur internet. Écartés pour l'instant : connecteur via n8n (accès depuis claude.ai, mais plus de pièces) et serveur dédié.

## 23/11/2026 · Approche technique

- **Décision :** application React avec React Flow (`@xyflow/react`), format JSON à clés françaises, construite en un seul fichier HTML.
- **Raison :** le composant d'édition peut être réutilisé dans d'autres applications React. Écarté : un fichier HTML écrit à la main (à réécrire pour toute réutilisation).

## 23/11/2026 · Modèle de données

- **Décision :** chaque schéma contient ses propres entités, avec un import d'entités depuis un autre schéma.
- **Raison :** plus simple pour la v1 ; un modèle partagé et référencé pourra venir plus tard.
