// Noyau de traduction : pur TypeScript, sans React ni navigateur (utilisable par src/format et le connecteur).
import { en } from './en'
import { fr } from './fr'

export type Langue = 'fr' | 'en'
export type Cle = keyof typeof fr
export type Variables = Record<string, string | number>
export const LANGUES: Langue[] = ['fr', 'en']

const TEXTES: Record<Langue, Record<Cle, string>> = { fr, en }
const CLE_STOCKAGE = 'esquisse:langue'

/** Texte d'une clé ; les variables {nom} sont remplacées en une passe (leur contenu reste littéral). */
export function traduire(langue: Langue, cle: Cle, vars?: Variables): string {
  const modele = TEXTES[langue][cle] ?? fr[cle]
  if (!vars) return modele
  return modele.replace(/\{(\w+)\}/g, (tout, nom: string) => (nom in vars ? String(vars[nom]) : tout))
}

/** Vrai si le texte est une clé connue (pour traduire une valeur du format, ex. un type de champ). */
export const estCle = (c: string): c is Cle => Object.prototype.hasOwnProperty.call(fr, c)

/** Accord au singulier : en français pour 0 et 1, en anglais pour 1 seulement. */
export const estSingulier = (langue: Langue, n: number): boolean => (langue === 'fr' ? n <= 1 : n === 1)

const estLangue = (v: unknown): v is Langue => v === 'fr' || v === 'en'

/** Choix enregistré s'il est valide, sinon langue du navigateur : français si elle commence par « fr », anglais sinon. */
export function langueDepart(choix: string | null, navigateur: string | undefined): Langue {
  if (estLangue(choix)) return choix
  return navigateur?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

type Zone = Pick<Storage, 'getItem' | 'setItem'>

export function creerMagasinLangue(zone: Zone | null, navigateur: string | undefined) {
  let choix: string | null = null
  try { choix = zone?.getItem(CLE_STOCKAGE) ?? null } catch { /* stockage indisponible */ }
  let langue = langueDepart(choix, navigateur)
  const abonnes = new Set<() => void>()
  return {
    lire: (): Langue => langue,
    changer(l: Langue) {
      if (l === langue) return
      langue = l
      try { zone?.setItem(CLE_STOCKAGE, l) } catch { /* le choix vaut pour la session */ }
      abonnes.forEach((f) => f())
    },
    abonner(f: () => void): () => void {
      abonnes.add(f)
      return () => { abonnes.delete(f) }
    },
  }
}
