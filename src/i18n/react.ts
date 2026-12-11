// Langue affichée : un magasin unique, lu par useSyncExternalStore (aucun fournisseur React nécessaire).
import { useCallback, useSyncExternalStore } from 'react'
import { creerMagasinLangue, traduire, type Cle, type Langue, type Variables } from './index'

function zoneNavigateur() {
  try { return window.localStorage } catch { return null }
}

const magasin = creerMagasinLangue(zoneNavigateur(), typeof navigator === 'undefined' ? undefined : navigator.language)
const appliquerLang = () => { if (typeof document !== 'undefined') document.documentElement.lang = magasin.lire() }
appliquerLang()
magasin.abonner(appliquerLang)

export const langueCourante = (): Langue => magasin.lire()
export const changerLangue = (l: Langue) => magasin.changer(l)
/** Traduction hors composant React (messages produits par des fonctions utilitaires). */
export const tr = (cle: Cle, vars?: Variables) => traduire(magasin.lire(), cle, vars)

export function useLangue(): [Langue, (l: Langue) => void] {
  return [useSyncExternalStore(magasin.abonner, magasin.lire), changerLangue]
}

export function useT(): (cle: Cle, vars?: Variables) => string {
  const [langue] = useLangue()
  return useCallback((cle: Cle, vars?: Variables) => traduire(langue, cle, vars), [langue])
}
