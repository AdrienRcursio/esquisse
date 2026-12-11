import {
  CARDINALITES, STATUTS, TYPES_FLUX, TYPES_NOEUD, TYPES_TACHE,
  type Lien, type Nature, type Noeud, type Resultat, type Schema,
} from './types'
import { traduire, type Cle, type Langue, type Variables } from '../i18n'

export function natureDe(l: Lien): Nature {
  return l.nature ?? 'flux'
}

export function nouveauSchema(titre: string): Schema {
  return { format: 'esquisse', version: 1, titre, noeuds: [], liens: [] }
}

export function exporterSchema(s: Schema): string {
  return JSON.stringify(s, null, 2)
}

/**
 * Analyse un texte JSON, éventuellement entouré de texte ou placé dans un bloc ```json.
 * Essais successifs : le texte entier, la découpe entre la première et la dernière accolade,
 * puis le contenu d'un bloc de code (clôturé par le même nombre d'accents graves qu'à l'ouverture).
 */
export function importerSchema(texte: string, langue: Langue = 'fr'): Resultat<Schema> {
  const t = texte.replace(/^﻿/, '').trim()
  const candidats: string[] = [t]
  const debut = t.indexOf('{'), fin = t.lastIndexOf('}')
  if (debut >= 0 && fin > debut && (debut > 0 || fin < t.length - 1)) candidats.push(t.slice(debut, fin + 1))
  const bloc = t.match(/(`{3,})(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n\1(?!`)/)
  if (bloc) candidats.push(bloc[2].trim())
  let brut: unknown
  let erreur: string | null = null
  for (const c of candidats) {
    try {
      brut = JSON.parse(c)
      erreur = null
      break
    } catch (e) {
      erreur = (e as Error).message
    }
  }
  if (erreur !== null) return { ok: false, erreurs: [traduire(langue, 'erreur.jsonIllisible', { detail: erreur })] }
  if (estObjet(brut) && Array.isArray(brut.noeuds)) {
    for (const n of brut.noeuds) if (estObjet(n) && n.texte === undefined) n.texte = ''
  }
  return validerSchema(brut, langue)
}

function estObjet(v: unknown): v is Record<string, any> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Vérifie la structure d'un schéma et rassemble toutes les erreurs. */
export function validerSchema(brut: unknown, langue: Langue = 'fr'): Resultat<Schema> {
  const err: string[] = []
  const t = (cle: Cle, vars?: Variables) => traduire(langue, cle, vars)
  if (!estObjet(brut)) return { ok: false, erreurs: [t('erreur.pasObjet')] }
  if (brut.format !== 'esquisse') err.push(t('erreur.format'))
  if (brut.version !== 1) err.push(t('erreur.version'))
  if (typeof brut.titre !== 'string') err.push(t('erreur.titre'))
  if (!Array.isArray(brut.noeuds)) err.push(t('erreur.noeuds'))
  if (!Array.isArray(brut.liens)) err.push(t('erreur.liens'))
  if (err.length) return { ok: false, erreurs: err }

  const noeuds = new Map<string, Noeud>()
  const ids = new Set<string>()
  const vuId = (id: unknown, sansId: Cle): boolean => {
    if (typeof id !== 'string' || !id) { err.push(t(sansId)); return false }
    if (ids.has(id)) { err.push(t('erreur.idDouble', { id })); return false }
    ids.add(id)
    return true
  }

  for (const n of brut.noeuds as any[]) {
    if (!estObjet(n)) { err.push(t('erreur.noeudPasObjet')); continue }
    if (!vuId(n.id, 'erreur.noeudSansId')) continue
    if (!TYPES_NOEUD.includes(n.type)) { err.push(t('erreur.typeInconnu', { id: n.id, type: String(n.type) })); continue }
    if (typeof n.texte !== 'string') err.push(t('erreur.texte', { id: n.id }))
    if (n.statut !== undefined && !STATUTS.includes(n.statut)) err.push(t('erreur.statut', { id: n.id, statut: String(n.statut) }))
    if (n.position !== undefined && !(estObjet(n.position) && typeof n.position.x === 'number' && typeof n.position.y === 'number'))
      err.push(t('erreur.position', { id: n.id }))
    if (n.taille !== undefined && !(estObjet(n.taille) && typeof n.taille.l === 'number' && typeof n.taille.h === 'number'))
      err.push(t('erreur.taille', { id: n.id }))
    if (n.type === 'entite' && n.champs !== undefined) {
      if (!Array.isArray(n.champs)) err.push(t('erreur.champsListe', { id: n.id }))
      else {
        const noms = new Set<string>()
        for (const c of n.champs) {
          const nom = estObjet(c) && typeof c.nom === 'string' ? c.nom.trim() : ''
          if (!nom) err.push(t('erreur.champSansNom', { id: n.id }))
          else if (noms.has(nom)) err.push(t('erreur.champDouble', { id: n.id, nom }))
          noms.add(nom)
        }
      }
    }
    noeuds.set(n.id, n as Noeud)
  }

  for (const n of noeuds.values()) {
    if (n.parent === undefined) continue
    const p = noeuds.get(n.parent)
    if (n.type === 'groupe') err.push(t('erreur.groupeDansGroupe', { id: n.id }))
    else if (!p) err.push(t('erreur.parentInconnu', { id: n.id, parent: n.parent }))
    else if (p.type !== 'groupe') err.push(t('erreur.parentPasGroupe', { id: n.id, parent: n.parent }))
  }

  for (const l of brut.liens as any[]) {
    if (!estObjet(l)) { err.push(t('erreur.lienPasObjet')); continue }
    if (!vuId(l.id, 'erreur.lienSansId')) continue
    const de = noeuds.get(l.de)
    const vers = noeuds.get(l.vers)
    if (!de) err.push(t('erreur.departInconnu', { id: l.id, de: String(l.de) }))
    if (!vers) err.push(t('erreur.arriveeInconnue', { id: l.id, vers: String(l.vers) }))
    if (!de || !vers) continue
    const e = erreurLien(l as Lien, de, vers, langue)
    if (e) err.push(t('erreur.lien', { id: l.id, erreur: e }))
  }

  // Cartes mentales : une branche a au plus un parent, et les branches ne forment pas de cycle.
  const parentDe = new Map<string, string>()
  for (const l of brut.liens as any[]) {
    if (!estObjet(l) || l.nature !== 'branche' || noeuds.get(l.vers)?.type !== 'branche') continue
    if (parentDe.has(l.vers)) err.push(t('erreur.plusieursParents', { id: l.vers }))
    else parentDe.set(l.vers, l.de)
  }
  for (const depart of parentDe.keys()) {
    const vus = new Set<string>()
    for (let n: string | undefined = depart; n; n = parentDe.get(n)) {
      if (vus.has(n)) { err.push(t('erreur.cycle', { id: depart })); break }
      vus.add(n)
    }
  }

  return err.length ? { ok: false, erreurs: err } : { ok: true, valeur: brut as Schema }
}

/** Règle de compatibilité entre un lien et ses extrémités. Renvoie un message ou null. */
export function erreurLien(l: Lien, de: Noeud, vers: Noeud, langue: Langue = 'fr'): string | null {
  const t = (cle: Cle, vars?: Variables) => traduire(langue, cle, vars)
  if (de.type === 'groupe' || vers.type === 'groupe') return t('lien.groupe')
  const nature = natureDe(l)
  if (nature === 'flux') {
    if (!TYPES_FLUX.includes(de.type) || !TYPES_FLUX.includes(vers.type))
      return t('lien.flux')
    return null
  }
  if (nature === 'branche') {
    if (vers.type !== 'branche') return t('lien.branche')
    return null
  }
  if (nature === 'relation') {
    if (de.type !== 'entite' || vers.type !== 'entite') return t('lien.relation')
    if (!CARDINALITES.includes(l.cardinalite as any)) return t('lien.cardinalite')
    return null
  }
  if (nature === 'donnees') {
    let entite: Noeud
    if (l.sens === 'lecture') {
      if (de.type !== 'entite' || !TYPES_TACHE.includes(vers.type)) return t('lien.lecture')
      entite = de
    } else if (l.sens === 'ecriture') {
      if (!TYPES_TACHE.includes(de.type) || vers.type !== 'entite') return t('lien.ecriture')
      entite = vers
    } else return t('lien.sens')
    if (l.champs !== undefined) {
      if (!Array.isArray(l.champs)) return t('lien.champsListe')
      const champsEntite = Array.isArray(entite.champs) ? entite.champs.filter((c) => estObjet(c)) : []
      const noms = new Set(champsEntite.map((c) => c.nom))
      const absents = l.champs.filter((c) => !noms.has(c))
      if (absents.length) return t('lien.champsAbsents', { id: entite.id, noms: absents.join(', ') })
    }
    return null
  }
  return t('lien.natureInconnue', { nature: String(nature) })
}
