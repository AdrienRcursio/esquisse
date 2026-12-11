// Format du schéma Esquisse (v1). C'est le contrat avec les agents :
// voir docs/FORMAT.md.

export type TypeNoeud = 'debut' | 'fin' | 'etape' | 'decision' | 'note' | 'groupe' | 'entite' | 'idee' | 'branche'
export type Statut = 'a-valider' | 'validee' | 'rejetee'
export type Couleur = 'gris' | 'bleu' | 'vert' | 'jaune' | 'rouge' | 'violet'
export type TypeChamp = 'texte' | 'nombre' | 'montant' | 'date' | 'booleen' | 'liste' | 'reference' | 'fichier'
export type Cote = 'haut' | 'bas' | 'gauche' | 'droite'
export type Nature = 'flux' | 'relation' | 'donnees' | 'branche'
export type Cardinalite = '1-1' | '1-N' | 'N-N'
export type Sens = 'lecture' | 'ecriture'

export interface Champ {
  nom: string
  type?: TypeChamp
  description?: string
  [cle: string]: unknown
}

export interface Noeud {
  id: string
  type: TypeNoeud
  texte: string
  acteur?: string
  statut?: Statut
  commentaire?: string
  couleur?: Couleur
  parent?: string
  position?: { x: number; y: number }
  taille?: { l: number; h: number }
  affichage?: 'cylindre' | 'detail'
  champs?: Champ[]
  [cle: string]: unknown
}

export interface Lien {
  id: string
  de: string
  vers: string
  texte?: string
  nature?: Nature
  cardinalite?: Cardinalite
  sens?: Sens
  champs?: string[]
  cote_de?: Cote
  cote_vers?: Cote
  [cle: string]: unknown
}

export interface Schema {
  format: 'esquisse'
  version: 1
  titre: string
  description?: string
  noeuds: Noeud[]
  liens: Lien[]
  [cle: string]: unknown
}

export type Resultat<T> = { ok: true; valeur: T } | { ok: false; erreurs: string[] }

export const TYPES_NOEUD: TypeNoeud[] = ['debut', 'fin', 'etape', 'decision', 'note', 'groupe', 'entite', 'idee', 'branche']
export const STATUTS: Statut[] = ['a-valider', 'validee', 'rejetee']
export const COULEURS: Couleur[] = ['gris', 'bleu', 'vert', 'jaune', 'rouge', 'violet']
export const TYPES_CHAMP: TypeChamp[] = ['texte', 'nombre', 'montant', 'date', 'booleen', 'liste', 'reference', 'fichier']
export const COTES: Cote[] = ['haut', 'bas', 'gauche', 'droite']
export const CARDINALITES: Cardinalite[] = ['1-1', '1-N', 'N-N']

/** Types de nœuds qui participent au flux du processus. */
export const TYPES_FLUX: TypeNoeud[] = ['debut', 'fin', 'etape', 'decision']
/** Types de nœuds qui peuvent lire ou écrire des données. */
export const TYPES_TACHE: TypeNoeud[] = ['etape', 'decision']
