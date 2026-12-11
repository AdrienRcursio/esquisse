export type Action =
  | 'outil-etape' | 'outil-decision' | 'outil-debut' | 'outil-note' | 'outil-groupe' | 'outil-entite' | 'outil-idee'
  | 'branche-enfant' | 'branche-soeur'
  | 'annuler' | 'retablir' | 'copier' | 'coller' | 'dupliquer' | 'supprimer' | 'echap'

const OUTILS: Record<string, Action> = {
  e: 'outil-etape', d: 'outil-decision', o: 'outil-debut', n: 'outil-note', g: 'outil-groupe', b: 'outil-entite',
  m: 'outil-idee',
}
const COMMANDES: Record<string, Action> = { z: 'annuler', y: 'retablir', c: 'copier', v: 'coller', d: 'dupliquer' }

export function actionPourTouche(evt: { key: string; ctrlKey: boolean; shiftKey: boolean; dansSaisie: boolean }): Action | null {
  if (evt.dansSaisie) return null
  const k = evt.key.toLowerCase()
  if (evt.ctrlKey) {
    if (k === 'z' && evt.shiftKey) return 'retablir'
    return COMMANDES[k] ?? null
  }
  if (evt.key === 'Delete' || evt.key === 'Backspace') return 'supprimer'
  if (evt.key === 'Escape') return 'echap'
  if (evt.key === 'Tab') return 'branche-enfant'
  if (evt.key === 'Enter') return 'branche-soeur'
  return OUTILS[k] ?? null
}
