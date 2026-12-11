// Opérations d'édition pures : chaque fonction renvoie un nouveau schéma
// sans jamais modifier celui qu'elle reçoit.
import { erreurLien } from './import-export'
import { tailleDe } from './mise-en-page'
import { traduire, type Langue } from '../i18n'
import type { Champ, Cote, Lien, Noeud, Resultat, Schema } from './types'

let compteur = 0
export function genererId(prefixe: 'n' | 'l' | 'e'): string {
  compteur = (compteur + 1) % 1296
  const alea = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0')
  return `${prefixe}_${alea}${compteur.toString(36).padStart(2, '0')}`
}

function idLibre(s: Schema, prefixe: 'n' | 'l' | 'e'): string {
  const pris = new Set([...s.noeuds.map((n) => n.id), ...s.liens.map((l) => l.id)])
  let id = genererId(prefixe)
  while (pris.has(id)) id = genererId(prefixe)
  return id
}

export function ajouterNoeud(s: Schema, n: Omit<Noeud, 'id'>): { schema: Schema; id: string } {
  const id = idLibre(s, n.type === 'entite' ? 'e' : 'n')
  const noeud: Noeud = { id, ...n } as Noeud
  if (noeud.type === 'entite') {
    noeud.affichage ??= 'cylindre'
    noeud.champs ??= []
  }
  return { schema: { ...s, noeuds: [...s.noeuds, noeud] }, id }
}

export function modifierNoeud(s: Schema, id: string, modif: Partial<Noeud>): Schema {
  return {
    ...s,
    noeuds: s.noeuds.map((n) => {
      if (n.id !== id) return n
      const r = { ...n, ...modif } as Noeud
      for (const k of Object.keys(modif)) if ((modif as any)[k] === undefined) delete (r as any)[k]
      return r
    }),
  }
}

export function deplacerNoeuds(s: Schema, positions: Record<string, { x: number; y: number }>): Schema {
  return {
    ...s,
    noeuds: s.noeuds.map((n) => (positions[n.id] ? { ...n, position: { ...positions[n.id] } } : n)),
  }
}

/** Branches qui descendent (sur tous les niveaux) des nœuds donnés. */
function descendants(s: Schema, ids: Iterable<string>): string[] {
  const res: string[] = []
  const vus = new Set(ids)
  const file = [...vus]
  while (file.length) {
    const p = file.shift()!
    for (const l of s.liens) {
      if (l.nature !== 'branche' || l.de !== p || vus.has(l.vers)) continue
      vus.add(l.vers)
      res.push(l.vers)
      file.push(l.vers)
    }
  }
  return res
}

/** Supprime des nœuds ou des liens. Un nœud supprimé emporte ses liens et les branches qui en descendent. */
export function supprimerElements(s: Schema, ids: string[]): Schema {
  const a = new Set([...ids, ...descendants(s, ids)])
  const noeuds = s.noeuds
    .filter((n) => !a.has(n.id))
    .map((n) => {
      if (n.parent && a.has(n.parent)) {
        const { parent: _p, ...reste } = n
        return reste as Noeud
      }
      return n
    })
  const liens = s.liens.filter((l) => !a.has(l.id) && !a.has(l.de) && !a.has(l.vers))
  return { ...s, noeuds, liens }
}

export function connecter(
  s: Schema, de: string, vers: string, cotes?: { cote_de?: Cote; cote_vers?: Cote }, langue: Langue = 'fr',
): Resultat<{ schema: Schema; id: string }> {
  const nd = s.noeuds.find((n) => n.id === de)
  const nv = s.noeuds.find((n) => n.id === vers)
  if (!nd || !nv) return { ok: false, erreurs: [traduire(langue, 'erreur.noeudIntrouvable')] }
  if (de === vers) return { ok: false, erreurs: [traduire(langue, 'erreur.lienSoiMeme')] }
  const lien: Lien = { id: idLibre(s, 'l'), de, vers }
  if (nv.type === 'branche') lien.nature = 'branche'
  else if (nd.type === 'entite' && nv.type === 'entite') Object.assign(lien, { nature: 'relation', cardinalite: '1-N' })
  else if (nd.type === 'entite') Object.assign(lien, { nature: 'donnees', sens: 'lecture' })
  else if (nv.type === 'entite') Object.assign(lien, { nature: 'donnees', sens: 'ecriture' })
  if (cotes?.cote_de) lien.cote_de = cotes.cote_de
  if (cotes?.cote_vers) lien.cote_vers = cotes.cote_vers
  const e = erreurLien(lien, nd, nv, langue)
  if (e) return { ok: false, erreurs: [e] }
  return { ok: true, valeur: { schema: { ...s, liens: [...s.liens, lien] }, id: lien.id } }
}

export function modifierLien(s: Schema, id: string, modif: Partial<Lien>): Schema {
  return {
    ...s,
    liens: s.liens.map((l) => {
      if (l.id !== id) return l
      const r = { ...l, ...modif } as Lien
      for (const k of Object.keys(modif)) if ((modif as any)[k] === undefined) delete (r as any)[k]
      return r
    }),
  }
}

/** Liens de données attachés à une entité. */
function estLienDonneesDe(l: Lien, idEntite: string): boolean {
  return l.nature === 'donnees' && (l.de === idEntite || l.vers === idEntite)
}

export function ajouterChamp(s: Schema, idEntite: string, c: Champ): Schema {
  const e = s.noeuds.find((n) => n.id === idEntite)
  if (!e || !c.nom.trim() || (e.champs ?? []).some((x) => x.nom === c.nom)) return s
  return modifierNoeud(s, idEntite, { champs: [...(e.champs ?? []), { ...c }] })
}

export function renommerChamp(s: Schema, idEntite: string, ancien: string, nouveau: string): Schema {
  const e = s.noeuds.find((n) => n.id === idEntite)
  const nom = nouveau.trim()
  if (!e || !nom || ancien === nom || (e.champs ?? []).some((c) => c.nom === nom)) return s
  const r = modifierNoeud(s, idEntite, {
    champs: (e.champs ?? []).map((c) => (c.nom === ancien ? { ...c, nom } : c)),
  })
  return {
    ...r,
    liens: r.liens.map((l) =>
      estLienDonneesDe(l, idEntite) && l.champs ? { ...l, champs: l.champs.map((c) => (c === ancien ? nom : c)) } : l,
    ),
  }
}

export function supprimerChamp(s: Schema, idEntite: string, nom: string): Schema {
  const e = s.noeuds.find((n) => n.id === idEntite)
  if (!e) return s
  const r = modifierNoeud(s, idEntite, { champs: (e.champs ?? []).filter((c) => c.nom !== nom) })
  return {
    ...r,
    liens: r.liens.map((l) =>
      estLienDonneesDe(l, idEntite) && l.champs ? { ...l, champs: l.champs.filter((c) => c !== nom) } : l,
    ),
  }
}

export function dupliquer(
  s: Schema, ids: string[], decalage = { x: 40, y: 40 },
): { schema: Schema; ids: string[] } {
  const choisis = new Set(ids)
  const correspondance = new Map<string, string>()
  let travail = s
  const nouveaux: Noeud[] = []
  for (const n of s.noeuds) {
    if (!choisis.has(n.id)) continue
    const id = idLibre(travail, n.type === 'entite' ? 'e' : 'n')
    correspondance.set(n.id, id)
    const copie: Noeud = structuredClone(n)
    copie.id = id
    if (copie.position) copie.position = { x: copie.position.x + decalage.x, y: copie.position.y + decalage.y }
    nouveaux.push(copie)
    travail = { ...travail, noeuds: [...travail.noeuds, copie] }
  }
  for (const c of nouveaux) if (c.parent && correspondance.has(c.parent)) c.parent = correspondance.get(c.parent)
  const liens: Lien[] = []
  for (const l of s.liens) {
    if (!correspondance.has(l.de) || !correspondance.has(l.vers)) continue
    const copie: Lien = structuredClone(l)
    copie.id = idLibre(travail, 'l')
    copie.de = correspondance.get(l.de)!
    copie.vers = correspondance.get(l.vers)!
    liens.push(copie)
    travail = { ...travail, liens: [...travail.liens, copie] }
  }
  return { schema: { ...s, noeuds: [...s.noeuds, ...nouveaux], liens: [...s.liens, ...liens] }, ids: nouveaux.map((n) => n.id) }
}

/**
 * Ajoute une branche de carte mentale, vide, prête à être écrite.
 * - `enfant` : rattachée à `idReference`, à sa droite, sous ses branches existantes ;
 * - `soeur` : rattachée au même parent que la branche `idReference`, juste en dessous d'elle
 *   (si `idReference` n'est pas une branche avec un parent, on crée un enfant).
 */
export function ajouterBranche(s: Schema, idReference: string, mode: 'enfant' | 'soeur'): { schema: Schema; id: string } {
  const ref = s.noeuds.find((n) => n.id === idReference)
  if (!ref) return { schema: s, id: '' }
  const lienParent = s.liens.find((l) => l.nature === 'branche' && l.vers === ref.id)
  const soeur = mode === 'soeur' && ref.type === 'branche' && lienParent
  const parent = soeur ? s.noeuds.find((n) => n.id === lienParent.de)! : ref
  const tp = tailleDe(parent)
  const pp = parent.position ?? { x: 0, y: 0 }
  const freres = s.liens
    .filter((l) => l.nature === 'branche' && l.de === parent.id)
    .map((l) => s.noeuds.find((n) => n.id === l.vers))
    .filter((n): n is Noeud => !!n?.position)

  const t = tailleDe({ id: '', type: 'branche', texte: '' })
  let pos: { x: number; y: number }
  if (soeur && ref.position) pos = { x: ref.position.x, y: ref.position.y + t.h + 12 }
  else if (freres.length) {
    const dernier = freres.reduce((a, b) => (b.position!.y > a.position!.y ? b : a))
    pos = { x: dernier.position!.x, y: dernier.position!.y + tailleDe(dernier).h + 12 }
  } else pos = { x: pp.x + tp.l + 60, y: Math.round(pp.y + tp.h / 2 - t.h / 2) }

  // On descend tant que la nouvelle branche chevaucherait une autre case.
  const autres = s.noeuds.filter((n) => n.position && n.type !== 'groupe')
  const chevauche = (p: { x: number; y: number }) =>
    autres.some((n) => {
      const tn = tailleDe(n)
      return p.x < n.position!.x + tn.l && n.position!.x < p.x + t.l && p.y < n.position!.y + tn.h && n.position!.y < p.y + t.h
    })
  while (chevauche(pos)) pos = { x: pos.x, y: pos.y + t.h + 12 }

  const { schema: s1, id } = ajouterNoeud(s, { type: 'branche', texte: '', position: pos })
  const r = connecter(s1, parent.id, id)
  return r.ok ? { schema: r.valeur.schema, id } : { schema: s, id: '' }
}

/**
 * Rend automatiques (côtés recalculés selon la position des cases) les points d'attache
 * des liens qui touchent les nœuds donnés. Renvoie le même objet si rien ne change.
 */
export function libererCotes(s: Schema, idsNoeuds: string[]): Schema {
  const ids = new Set(idsNoeuds)
  let change = false
  const liens = s.liens.map((l) => {
    if (!(ids.has(l.de) || ids.has(l.vers)) || (l.cote_de === undefined && l.cote_vers === undefined)) return l
    change = true
    const { cote_de: _d, cote_vers: _v, ...reste } = l
    return reste as Lien
  })
  return change ? { ...s, liens } : s
}

/**
 * Remet un schéma en cohérence après une opération composite (collage) :
 * retire des liens de données les champs absents de l'entité (et le lien s'il n'en reste aucun),
 * et retire les rattachements à un groupe disparu. Renvoie le même objet si rien ne change.
 */
export function assainir(s: Schema): Schema {
  let change = false
  const parId = new Map(s.noeuds.map((n) => [n.id, n]))
  const noeuds = s.noeuds.map((n) => {
    if (n.parent && parId.get(n.parent)?.type !== 'groupe') {
      change = true
      const { parent: _p, ...reste } = n
      return reste as Noeud
    }
    return n
  })
  const liens: Lien[] = []
  for (const l of s.liens) {
    if (l.nature !== 'donnees' || !l.champs) { liens.push(l); continue }
    const entite = parId.get(l.sens === 'ecriture' ? l.vers : l.de)
    const noms = new Set((entite?.champs ?? []).map((c) => c.nom))
    const champs = l.champs.filter((c) => noms.has(c))
    if (champs.length === l.champs.length) { liens.push(l); continue }
    change = true
    if (champs.length) liens.push({ ...l, champs })
  }
  return change ? { ...s, noeuds, liens } : s
}

export function importerEntites(cible: Schema, source: Schema, ids: string[]): Schema {
  const choisis = new Set(ids)
  const correspondance = new Map<string, string>()
  let travail = cible
  const noms = new Set(cible.noeuds.filter((n) => n.type === 'entite').map((n) => n.texte))
  for (const n of source.noeuds) {
    if (n.type !== 'entite' || !choisis.has(n.id)) continue
    const copie: Noeud = structuredClone(n)
    copie.id = idLibre(travail, 'e')
    delete copie.position
    delete copie.parent
    let texte = n.texte
    for (let i = 2; noms.has(texte); i++) texte = `${n.texte} (${i})`
    copie.texte = texte
    noms.add(texte)
    correspondance.set(n.id, copie.id)
    travail = { ...travail, noeuds: [...travail.noeuds, copie] }
  }
  for (const l of source.liens) {
    if (l.nature !== 'relation' || !correspondance.has(l.de) || !correspondance.has(l.vers)) continue
    const copie: Lien = structuredClone(l)
    copie.id = idLibre(travail, 'l')
    copie.de = correspondance.get(l.de)!
    copie.vers = correspondance.get(l.vers)!
    travail = { ...travail, liens: [...travail.liens, copie] }
  }
  return travail
}
