import { Graph, layout } from '@dagrejs/dagre'
import type { Noeud, Schema, TypeNoeud } from './types'

export const TAILLES_DEFAUT: Record<TypeNoeud, { l: number; h: number }> = {
  etape: { l: 160, h: 64 },
  decision: { l: 120, h: 120 },
  debut: { l: 96, h: 96 },
  fin: { l: 96, h: 96 },
  note: { l: 180, h: 100 },
  entite: { l: 140, h: 90 },
  groupe: { l: 240, h: 160 },
  idee: { l: 150, h: 56 },
  branche: { l: 120, h: 32 },
}

const MARGE_GROUPE = 24
const TITRE_GROUPE = 32
const ECART = 80

export function tailleDe(n: Noeud): { l: number; h: number } {
  if (n.taille) return n.taille
  if (n.type === 'entite' && n.affichage === 'detail') {
    return { l: 320, h: Math.max(90, 32 * (n.champs?.length ?? 0)) }
  }
  // Une branche est un simple texte : sa largeur suit le texte (une seule ligne jusqu'à 260 px).
  if (n.type === 'branche') return { l: Math.max(60, Math.min(260, 8 * n.texte.length + 20)), h: 32 }
  return TAILLES_DEFAUT[n.type]
}

type Boite = { x: number; y: number; l: number; h: number }
const boite = (n: Noeud): Boite => ({ ...n.position!, ...tailleDe(n) })
const chevauche = (a: Boite, b: Boite) =>
  a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h

/** Bas du schéma (plus grand y + h) et bord gauche, pour les nœuds placés hors groupes. */
function limites(noeuds: Noeud[]): { bas: number; gauche: number } {
  const places = noeuds.filter((n) => n.position && n.type !== 'groupe')
  if (!places.length) return { bas: -ECART, gauche: 0 }
  return {
    bas: Math.max(...places.map((n) => n.position!.y + tailleDe(n).h)),
    gauche: Math.min(...places.map((n) => n.position!.x)),
  }
}

/** Redimensionne chaque groupe autour de ses enfants ; un groupe vide sans position est placé sous le schéma. */
function ajusterGroupes(noeuds: Noeud[]): Noeud[] {
  const res = noeuds.map((n) => ({ ...n }))
  for (const g of res) {
    if (g.type !== 'groupe') continue
    const enfants = res.filter((n) => n.parent === g.id && n.position)
    if (enfants.length) {
      const x1 = Math.min(...enfants.map((n) => n.position!.x))
      const y1 = Math.min(...enfants.map((n) => n.position!.y))
      const x2 = Math.max(...enfants.map((n) => n.position!.x + tailleDe(n).l))
      const y2 = Math.max(...enfants.map((n) => n.position!.y + tailleDe(n).h))
      g.position = { x: x1 - MARGE_GROUPE, y: y1 - TITRE_GROUPE }
      g.taille = { l: x2 - x1 + 2 * MARGE_GROUPE, h: y2 - y1 + TITRE_GROUPE + MARGE_GROUPE }
    } else {
      g.taille ??= { ...TAILLES_DEFAUT.groupe }
      if (!g.position) {
        const { bas, gauche } = limites(res)
        g.position = { x: gauche, y: bas + ECART }
      }
    }
  }
  return res
}

/** Recalcule toutes les positions (dagre, de gauche à droite). */
export function placerTout(s: Schema): Schema {
  const g = new Graph({ compound: true, multigraph: true })
  g.setGraph({ rankdir: 'LR', nodesep: 40, ranksep: ECART, marginx: 0, marginy: 0 })
  g.setDefaultEdgeLabel(() => ({}))
  const dansDagre = new Set<string>()
  const groupesAvecEnfants = new Set(s.noeuds.filter((n) => n.parent).map((n) => n.parent!))
  const parId = new Map(s.noeuds.map((n) => [n.id, n]))
  // Entités reliées à une tâche par un lien de données : hors du flux, placées ensuite au-dessus de leurs tâches.
  const tachesDe = new Map<string, string[]>()
  for (const l of s.liens) {
    if (l.nature !== 'donnees') continue
    const [e, t] = l.sens === 'ecriture' ? [l.vers, l.de] : [l.de, l.vers]
    if (parId.get(e)?.type !== 'entite' || parId.get(e)?.parent || !parId.has(t)) continue
    tachesDe.set(e, [...(tachesDe.get(e) ?? []), t])
  }
  for (const n of s.noeuds) {
    if (n.type === 'note' || tachesDe.has(n.id)) continue
    if (n.type === 'groupe') {
      if (groupesAvecEnfants.has(n.id)) {
        g.setNode(n.id, { paddingLeft: MARGE_GROUPE, paddingRight: MARGE_GROUPE, paddingTop: TITRE_GROUPE, paddingBottom: MARGE_GROUPE })
        dansDagre.add(n.id)
      }
      continue
    }
    const t = tailleDe(n)
    g.setNode(n.id, { width: t.l, height: t.h })
    dansDagre.add(n.id)
  }
  for (const n of s.noeuds) if (n.parent && dansDagre.has(n.id) && dansDagre.has(n.parent)) g.setParent(n.id, n.parent)
  for (const l of s.liens) {
    if (!dansDagre.has(l.de) || !dansDagre.has(l.vers) || l.de === l.vers) continue
    // Une flèche avec libellé réserve la place du libellé, pour qu'il ne touche pas les cases voisines.
    const libelle = l.texte ?? (l.nature === 'relation' ? '1 to N' : l.nature === 'donnees' ? 'lit champs' : '')
    g.setEdge(l.de, l.vers, libelle ? { width: 7 * libelle.length + 24, height: 22, labelpos: 'c' } : {}, l.id)
  }
  layout(g)

  // Les groupes et les notes sont repositionnés ensuite : on efface leur position (et la taille des groupes).
  let noeuds: Noeud[] = s.noeuds.map((n) => {
    if (!dansDagre.has(n.id) || n.type === 'groupe') {
      const { position: _p, ...reste } = n
      if (n.type === 'groupe') delete reste.taille
      return reste as Noeud
    }
    const p = g.node(n.id) as { x: number; y: number }
    const t = tailleDe(n)
    return { ...n, position: { x: Math.round(p.x - t.l / 2), y: Math.round(p.y - t.h / 2) } }
  })

  // Entités de données : au-dessus de leurs tâches, centrées sur elles ; décalées vers la droite en cas de chevauchement.
  for (const [idEntite, idsTaches] of tachesDe) {
    const taches = idsTaches.map((id) => noeuds.find((n) => n.id === id)).filter((n): n is Noeud => !!n?.position)
    if (!taches.length) continue
    const e = noeuds.find((n) => n.id === idEntite)!
    const t = tailleDe(e)
    const cx = taches.reduce((somme, n) => somme + n.position!.x + tailleDe(n).l / 2, 0) / taches.length
    const haut = Math.min(...taches.map((n) => n.position!.y))
    let pos = { x: Math.round(cx - t.l / 2), y: haut - t.h - ECART }
    const autres = noeuds.filter((n) => n !== e && n.position && n.type !== 'groupe')
    while (autres.some((n) => chevauche({ ...pos, ...t }, boite(n)))) pos = { x: pos.x + t.l + 40, y: pos.y }
    e.position = pos
  }

  // Notes : alignées sur une ligne, 80 px sous le schéma.
  const { bas, gauche } = limites(noeuds)
  let x = gauche
  noeuds = noeuds.map((n) => {
    if (n.type !== 'note') return n
    const p = { x, y: bas + ECART }
    x += tailleDe(n).l + 40
    return { ...n, position: p }
  })
  return { ...s, noeuds: ajusterGroupes(noeuds) }
}

/** Place seulement les nœuds sans position, sans bouger les autres. */
export function placerManquants(s: Schema): Schema {
  const horsGroupes = s.noeuds.filter((n) => n.type !== 'groupe')
  if (!horsGroupes.some((n) => n.position)) return placerTout(s)
  if (horsGroupes.every((n) => n.position) && s.noeuds.every((n) => n.type !== 'groupe' || (n.position && n.taille)))
    return s

  const noeuds = s.noeuds.map((n) => ({ ...n }))
  const parId = new Map(noeuds.map((n) => [n.id, n]))
  let curseurBas: number | null = null
  let curseurX = 0
  for (const n of noeuds) {
    if (n.position || n.type === 'groupe') continue
    const t = tailleDe(n)
    const pred = s.liens.map((l) => (l.vers === n.id ? parId.get(l.de) : undefined))
      .find((p) => p && p.position && p.type !== 'groupe')
    let pos: { x: number; y: number }
    if (pred) {
      pos = { x: pred.position!.x + tailleDe(pred).l + ECART, y: pred.position!.y }
    } else {
      if (curseurBas === null) {
        const lim = limites(noeuds)
        curseurBas = lim.bas + ECART
        curseurX = lim.gauche
      }
      pos = { x: curseurX, y: curseurBas }
      curseurX += t.l + 40
    }
    const autres = noeuds.filter((m) => m !== n && m.position && m.type !== 'groupe')
    while (autres.some((m) => chevauche({ ...pos, ...t }, boite(m)))) pos = { x: pos.x, y: pos.y + t.h + 40 }
    n.position = pos
  }
  return { ...s, noeuds: ajusterGroupes(noeuds) }
}

/**
 * Range un schéma en couloirs : les groupes sont empilés de haut en bas (dans leur ordre vertical actuel),
 * avec la même largeur ; dans chaque couloir, les cases sont placées de gauche à droite selon les flèches
 * internes au couloir. Les cases hors couloir vont sous le dernier couloir. Les côtés imposés des flèches
 * sont libérés : les flèches entre couloirs partent alors par le bas ou le haut.
 */
export function rangerParCouloir(s: Schema): Schema {
  const groupes = s.noeuds
    .filter((n) => n.type === 'groupe')
    .sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0))
  const ids = new Set(groupes.map((g) => g.id))
  const x0 = groupes.length ? Math.min(...groupes.map((g) => g.position?.x ?? 0)) : 0
  let y = groupes.length ? Math.min(...groupes.map((g) => g.position?.y ?? 0)) : 0
  const positions = new Map<string, { x: number; y: number }>()
  const tailles = new Map<string, { l: number; h: number }>()

  // Place un ensemble de cases de gauche à droite ; renvoie leurs positions relatives et l'encombrement.
  const placer = (cases: Noeud[]) => {
    const g = new Graph({ multigraph: true })
    g.setGraph({ rankdir: 'LR', nodesep: 30, ranksep: 60, marginx: 0, marginy: 0 })
    g.setDefaultEdgeLabel(() => ({}))
    const dedans = new Set(cases.map((n) => n.id))
    for (const n of cases) { const t = tailleDe(n); g.setNode(n.id, { width: t.l, height: t.h }) }
    for (const l of s.liens) {
      if (!dedans.has(l.de) || !dedans.has(l.vers) || l.de === l.vers) continue
      g.setEdge(l.de, l.vers, l.texte ? { width: 7 * l.texte.length + 24, height: 22, labelpos: 'c' } : {}, l.id)
    }
    layout(g)
    const res = new Map<string, { x: number; y: number }>()
    for (const n of cases) {
      const p = g.node(n.id) as { x: number; y: number }, t = tailleDe(n)
      res.set(n.id, { x: p.x - t.l / 2, y: p.y - t.h / 2 })
    }
    const xs = cases.map((n) => res.get(n.id)!.x), ys = cases.map((n) => res.get(n.id)!.y)
    const minX = Math.min(...xs), minY = Math.min(...ys)
    for (const [k, p] of res) res.set(k, { x: Math.round(p.x - minX), y: Math.round(p.y - minY) })
    const l = Math.max(...cases.map((n) => res.get(n.id)!.x + tailleDe(n).l))
    const h = Math.max(...cases.map((n) => res.get(n.id)!.y + tailleDe(n).h))
    return { res, l, h }
  }

  // 1. Dans chaque couloir, les cases reliées entre elles sont placées de gauche à droite (dagre).
  const xAbs = new Map<string, number>()
  const couloirs = groupes.map((g) => {
    const cases = s.noeuds.filter((n) => n.parent === g.id && n.type !== 'groupe')
    const dedans = new Set(cases.map((n) => n.id))
    const reliee = (n: Noeud) => s.liens.some((l) => l.de !== l.vers && dedans.has(l.de) && dedans.has(l.vers) && (l.de === n.id || l.vers === n.id))
    const liees = cases.filter(reliee)
    const bloc = liees.length ? placer(liees) : null
    if (bloc) for (const [k, q] of bloc.res) xAbs.set(k, x0 + MARGE_GROUPE + q.x)
    return { g, bloc, isolees: cases.filter((n) => !reliee(n)) }
  })

  // 2. Les cases sans flèche dans leur couloir (ex. validations) forment une ligne en haut du couloir,
  //    chacune au-dessus des cases d'autres couloirs auxquelles elle est reliée.
  const centreX = (id: string) => xAbs.get(id)! + tailleDe(s.noeuds.find((n) => n.id === id)!).l / 2
  const lignes = couloirs.map((c) => {
    const voulu = new Map(c.isolees.map((n) => {
      const voisins = s.liens.flatMap((l) => (l.de === n.id ? [l.vers] : l.vers === n.id ? [l.de] : [])).filter((v) => xAbs.has(v))
      return [n.id, voisins.length ? voisins.reduce((a, v) => a + centreX(v), 0) / voisins.length : Infinity] as const
    }))
    const ordre = [...c.isolees].sort((a, b) => voulu.get(a.id)! - voulu.get(b.id)!)
    let droite = x0 + MARGE_GROUPE - 30
    for (const n of ordre) {
      const l = tailleDe(n).l, cx = voulu.get(n.id)!
      const x = Math.round(Math.max(Number.isFinite(cx) ? cx - l / 2 : -Infinity, droite + 30))
      xAbs.set(n.id, x)
      droite = x + l
    }
    return { hauteur: ordre.length ? Math.max(...ordre.map((n) => tailleDe(n).h)) : 0, droite }
  })

  // 3. Couloirs empilés, tous de la largeur du plus large.
  const largeur = Math.max(TAILLES_DEFAUT.groupe.l, ...couloirs.map((c, i) =>
    Math.max(c.bloc ? c.bloc.l + 2 * MARGE_GROUPE : 0, lignes[i].hauteur ? lignes[i].droite - x0 + MARGE_GROUPE : 0)))
  couloirs.forEach((c, i) => {
    const ligne = lignes[i].hauteur
    const decalage = ligne && c.bloc ? ligne + 40 : ligne
    const contenu = decalage + (c.bloc?.h ?? 0)
    const h = contenu ? contenu + TITRE_GROUPE + MARGE_GROUPE : (c.g.taille?.h ?? TAILLES_DEFAUT.groupe.h)
    positions.set(c.g.id, { x: x0, y })
    tailles.set(c.g.id, { l: largeur, h })
    for (const n of c.isolees) positions.set(n.id, { x: xAbs.get(n.id)!, y: y + TITRE_GROUPE + Math.round((ligne - tailleDe(n).h) / 2) })
    if (c.bloc) for (const [k, q] of c.bloc.res) positions.set(k, { x: xAbs.get(k)!, y: y + TITRE_GROUPE + decalage + q.y })
    y += h
  })

  const libres = s.noeuds.filter((n) => n.type !== 'groupe' && !(n.parent && ids.has(n.parent)))
  if (libres.length) {
    const p = placer(libres)
    const haut = groupes.length ? y + ECART : y
    for (const [k, q] of p.res) positions.set(k, { x: x0 + q.x, y: haut + q.y })
  }

  const noeuds = s.noeuds.map((n) => {
    const p = positions.get(n.id)
    if (!p) return n
    const t = tailles.get(n.id)
    return t ? { ...n, position: p, taille: t } : { ...n, position: p }
  })
  const liens = s.liens.map((l) => {
    if (l.cote_de === undefined && l.cote_vers === undefined) return l
    const { cote_de: _d, cote_vers: _v, ...reste } = l
    return reste as typeof l
  })
  return { ...s, noeuds, liens }
}
