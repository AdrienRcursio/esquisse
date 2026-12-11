import { createContext, useContext } from 'react'

export interface ActionsEditeur {
  /** Identifiant de l'élément en cours d'édition de texte (nœud, lien, ou `idEntite:champ:nom`). */
  editionId: string | null
  setEditionId: (id: string | null) => void
  validerTexteNoeud: (id: string, texte: string) => void
  validerTexteLien: (id: string, texte: string) => void
  renommerChamp: (idEntite: string, ancien: string, nouveau: string) => void
  redimensionner: (id: string, p: { x: number; y: number; width: number; height: number }) => void
  /** Carte mentale : crée une branche enfant (ou sœur) et passe en saisie. */
  creerBranche: (idReference: string, mode: 'enfant' | 'soeur') => void
}

export const EditeurContexte = createContext<ActionsEditeur | null>(null)

export function useEditeur(): ActionsEditeur {
  const c = useContext(EditeurContexte)
  if (!c) throw new Error('useEditeur doit être utilisé dans EditeurSchema')
  return c
}

export const idChamp = (idEntite: string, nom: string) => `${idEntite}:champ:${nom}`
