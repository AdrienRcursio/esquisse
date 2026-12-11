export interface Historique<T> {
  present(): T
  pousser(v: T): void
  /** Remplace l'état courant sans créer d'étape d'annulation. */
  remplacer(v: T): void
  annuler(): T | null
  retablir(): T | null
  peutAnnuler(): boolean
  peutRetablir(): boolean
}

export function creerHistorique<T>(initial: T, limite = 100): Historique<T> {
  const passe: T[] = []
  let futur: T[] = []
  let courant = initial
  return {
    present: () => courant,
    pousser(v) {
      passe.push(courant)
      if (passe.length > limite) passe.shift()
      courant = v
      futur = []
    },
    remplacer(v) {
      courant = v
    },
    annuler() {
      const v = passe.pop()
      if (v === undefined) return null
      futur.push(courant)
      courant = v
      return v
    },
    retablir() {
      const v = futur.pop()
      if (v === undefined) return null
      passe.push(courant)
      courant = v
      return v
    },
    peutAnnuler: () => passe.length > 0,
    peutRetablir: () => futur.length > 0,
  }
}
