// Conversion du schéma (positions absolues) vers les nœuds et liens React Flow.
import type { Edge, Node } from '@xyflow/react'
import { natureDe, tailleDe, type Cote, type Lien, type Noeud, type Schema } from '../format'

export type DonneesNoeud = { noeud: Noeud; couleur?: string }
/** `decalage` : écart (px) du point d'attache par rapport au milieu du côté, au départ et à l'arrivée. */
export type DonneesLien = { lien: Lien; de: Noeud; vers: Noeud; couleur?: string; decalage?: { de: number; vers: number } }

/** Écart entre deux flèches attachées au même côté d'une case. */
const ECART_ATTACHES = 22

/**
 * Répartit les flèches de flux qui partagent un même côté d'une case : au lieu de toutes partir du milieu
 * (et de se superposer, surtout un aller et son retour), elles s'attachent côte à côte, triées selon la
 * position de l'autre case pour ne pas se croiser au départ. À égalité (aller-retour entre deux mêmes
 * cases), l'ordre des identifiants est le même aux deux bouts, donc les deux traits restent parallèles.
 */
function repartirAttaches(edges: LienRF[], parId: Map<string, Noeud>) {
  const parCote = new Map<string, { e: LienRF; bout: 'de' | 'vers'; autre: Noeud }[]>()
  for (const e of edges) {
    if (e.type !== 'flux') continue
    for (const bout of ['de', 'vers'] as const) {
      const id = bout === 'de' ? e.source : e.target
      const cote = bout === 'de' ? e.sourceHandle : e.targetHandle
      const autre = parId.get(bout === 'de' ? e.target : e.source)!
      const cle = `${id}|${cote}`
      if (!parCote.has(cle)) parCote.set(cle, [])
      parCote.get(cle)!.push({ e, bout, autre })
    }
  }
  for (const [cle, liste] of parCote) {
    if (liste.length < 2) continue
    const [id, cote] = cle.split('|')
    const t = tailleDe(parId.get(id)!)
    const vertical = cote === 'gauche' || cote === 'droite'
    const longueur = vertical ? t.h : t.l
    const axe = (m: Noeud) => (vertical ? centre(m).y : centre(m).x)
    liste.sort((a, b) => axe(a.autre) - axe(b.autre) || (a.e.id < b.e.id ? -1 : a.e.id > b.e.id ? 1 : 0))
    const ecart = Math.min(ECART_ATTACHES, (longueur * 0.7) / (liste.length - 1))
    liste.forEach((x, i) => {
      const data = x.e.data!
      data.decalage = { de: data.decalage?.de ?? 0, vers: data.decalage?.vers ?? 0 }
      data.decalage[x.bout] = (i - (liste.length - 1) / 2) * ecart
    })
  }
}

const COULEUR_DEFAUT: Partial<Record<Noeud['type'], string>> = { idee: 'bleu', entite: 'bleu', note: 'jaune' }

/** Couleur d'une case de carte mentale : la sienne, sinon celle du premier ancêtre (par les liens de branche) qui en a une. */
function couleursCartes(s: Schema): Map<string, string> {
  const parId = new Map(s.noeuds.map((n) => [n.id, n]))
  const parent = new Map<string, string>()
  for (const l of s.liens) if (l.nature === 'branche') parent.set(l.vers, l.de)
  const res = new Map<string, string>()
  const couleur = (id: string, vus = new Set<string>()): string => {
    if (res.has(id)) return res.get(id)!
    const n = parId.get(id)
    const p = parent.get(id)
    let c: string
    if (n?.couleur) c = n.couleur
    else if (p && !vus.has(p)) { vus.add(id); c = couleur(p, vus) }
    else c = (n && COULEUR_DEFAUT[n.type]) ?? 'gris'
    res.set(id, c)
    return c
  }
  for (const n of s.noeuds) if (n.type === 'branche' || n.type === 'idee') couleur(n.id)
  return res
}
export type NoeudRF = Node<DonneesNoeud>
export type LienRF = Edge<DonneesLien>

/** Position absolue d'un nœud à partir de sa position React Flow (relative à son groupe s'il en a un). */
export function positionAbsolue(s: Schema, idNoeud: string, posRelative: { x: number; y: number }) {
  const n = s.noeuds.find((x) => x.id === idNoeud)
  const p = n?.parent ? s.noeuds.find((x) => x.id === n.parent) : undefined
  if (!p?.position) return { ...posRelative }
  return { x: posRelative.x + p.position.x, y: posRelative.y + p.position.y }
}

function centre(n: Noeud) {
  const t = tailleDe(n)
  const p = n.position ?? { x: 0, y: 0 }
  return { x: p.x + t.l / 2, y: p.y + t.h / 2 }
}

/** Côtés par défaut d'un lien : selon la position relative des deux cases. */
function cotesParDefaut(de: Noeud, vers: Noeud, gDe?: Noeud, gVers?: Noeud): { source: Cote; cible: Cote } {
  const a = centre(de), b = centre(vers)
  const dx = b.x - a.x, dy = b.y - a.y
  // Cases dans deux couloirs empilés (sans recouvrement vertical) : la flèche passe par le bas ou le haut.
  const empiles = !!gDe && !!gVers && gDe !== gVers && !!gDe.position && !!gVers.position && (
    gDe.position.y + tailleDe(gDe).h <= gVers.position.y || gVers.position.y + tailleDe(gVers).h <= gDe.position.y)
  const r: { source: Cote; cible: Cote } = !empiles && Math.abs(dx) >= Math.abs(dy)
    ? (dx >= 0 ? { source: 'droite', cible: 'gauche' } : { source: 'gauche', cible: 'droite' })
    : (dy >= 0 ? { source: 'bas', cible: 'haut' } : { source: 'haut', cible: 'bas' })
  // Entité en vue détaillée : ses champs occupent le côté droit, on part donc du haut ou du bas.
  const detail = (n: Noeud) => n.type === 'entite' && n.affichage === 'detail'
  if (detail(de) && r.source === 'droite') r.source = dy >= 0 ? 'bas' : 'haut'
  if (detail(vers) && r.cible === 'droite') r.cible = dy >= 0 ? 'haut' : 'bas'
  return r
}

/**
 * @param mesurer largeur en pixels d'un texte de branche, à la police affichée (fournie par l'éditeur ;
 * sans elle, on garde l'estimation de `tailleDe`).
 */
export function versReactFlow(s: Schema, selection: string[], mesurer?: (texte: string) => number): { nodes: NoeudRF[]; edges: LienRF[] } {
  const choisis = new Set(selection)
  const parId = new Map(s.noeuds.map((n) => [n.id, n]))
  const couleurs = couleursCartes(s)
  const ordonnes = [...s.noeuds.filter((n) => n.type === 'groupe'), ...s.noeuds.filter((n) => n.type !== 'groupe')]
  const nodes: NoeudRF[] = ordonnes.map((n) => {
    const t = tailleDe(n)
    const abs = n.position ?? { x: 0, y: 0 }
    const parent = n.parent ? parId.get(n.parent) : undefined
    const position = parent?.position ? { x: abs.x - parent.position.x, y: abs.y - parent.position.y } : { ...abs }
    const rf: NoeudRF = {
      id: n.id,
      type: n.type,
      position,
      data: couleurs.has(n.id) ? { noeud: n, couleur: couleurs.get(n.id) } : { noeud: n },
      // Une branche a la largeur de son texte (mesuré), pour que le trait parte juste après.
      width: n.type === 'branche' && mesurer ? Math.max(40, Math.ceil(mesurer(n.texte)) + 16) : t.l,
      height: t.h,
      selected: choisis.has(n.id),
      zIndex: n.type === 'groupe' ? -1 : 0,
    }
    if (parent) rf.parentId = parent.id
    return rf
  })
  const edges: LienRF[] = []
  for (const l of s.liens) {
    const de = parId.get(l.de), vers = parId.get(l.vers)
    if (!de || !vers) continue
    const estBranche = natureDe(l) === 'branche'
    // Carte mentale : les branches partent toujours sur le côté (gauche ou droite), comme un arbre horizontal.
    const def = estBranche
      ? (centre(vers).x >= centre(de).x ? { source: 'droite' as Cote, cible: 'gauche' as Cote } : { source: 'gauche' as Cote, cible: 'droite' as Cote })
      : cotesParDefaut(de, vers, de.parent ? parId.get(de.parent) : undefined, vers.parent ? parId.get(vers.parent) : undefined)
    edges.push({
      id: l.id,
      source: l.de,
      target: l.vers,
      sourceHandle: l.cote_de ?? def.source,
      targetHandle: l.cote_vers ?? def.cible,
      type: natureDe(l),
      data: estBranche ? { lien: l, de, vers, couleur: couleurs.get(vers.id) ?? couleurs.get(de.id) ?? 'gris' } : { lien: l, de, vers },
      selected: choisis.has(l.id),
    })
  }
  repartirAttaches(edges, parId)
  return { nodes, edges }
}
