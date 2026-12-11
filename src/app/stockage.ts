// Enregistrement automatique dans le navigateur (filet de sécurité).
import type { Resultat, Schema } from '../format'
import { tr } from '../i18n/react'

export interface EntreeIndex { id: string; titre: string; maj: string; fichier?: string }
type Zone = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const CLE_INDEX = 'esquisse:index'
const cleSchema = (id: string) => `esquisse:schema:${id}`

export function creerStockage(zone: Zone) {
  const lireIndex = (): EntreeIndex[] => {
    try {
      const v = JSON.parse(zone.getItem(CLE_INDEX) ?? '[]')
      return Array.isArray(v) ? v : []
    } catch {
      return []
    }
  }

  return {
    lister(): EntreeIndex[] {
      return [...lireIndex()].sort((a, b) => b.maj.localeCompare(a.maj))
    },
    lire(id: string): Schema | null {
      try {
        const v = zone.getItem(cleSchema(id))
        return v ? (JSON.parse(v) as Schema) : null
      } catch {
        return null
      }
    },
    ecrire(id: string, s: Schema, fichier?: string): Resultat<void> {
      try {
        const index = lireIndex()
        const ancienne = index.find((e) => e.id === id)
        const entree: EntreeIndex = { id, titre: s.titre, maj: new Date().toISOString() }
        const f = fichier ?? ancienne?.fichier
        if (f) entree.fichier = f
        zone.setItem(cleSchema(id), JSON.stringify(s))
        zone.setItem(CLE_INDEX, JSON.stringify([...index.filter((e) => e.id !== id), entree]))
        return { ok: true, valeur: undefined }
      } catch {
        return { ok: false, erreurs: [tr('app.stockagePlein')] }
      }
    },
    supprimer(id: string): void {
      try {
        zone.removeItem(cleSchema(id))
        zone.setItem(CLE_INDEX, JSON.stringify(lireIndex().filter((e) => e.id !== id)))
      } catch {
        /* rien à faire : le stockage est indisponible */
      }
    },
    trouverParFichier(nom: string): string | null {
      return lireIndex().find((e) => e.fichier === nom)?.id ?? null
    },
  }
}

export type Stockage = ReturnType<typeof creerStockage>
