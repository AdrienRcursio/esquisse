import { describe, expect, test } from 'vitest'
import { positionAbsolue, versReactFlow } from '../../src/editeur/conversion'
import type { Schema } from '../../src/format'

function exemple(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'T',
    noeuds: [
      { id: 'a', type: 'etape', texte: 'A', position: { x: 100, y: 100 }, parent: 'g' },
      { id: 'b', type: 'etape', texte: 'B', position: { x: 400, y: 100 } },
      { id: 'c', type: 'etape', texte: 'C', position: { x: 400, y: 400 } },
      { id: 'g', type: 'groupe', texte: 'G', position: { x: 50, y: 60 }, taille: { l: 300, h: 200 } },
    ],
    liens: [
      { id: 'l1', de: 'a', vers: 'b', cote_de: 'bas', cote_vers: 'haut' },
      { id: 'l2', de: 'b', vers: 'c' },
      { id: 'l3', de: 'a', vers: 'b' },
    ],
  }
}

describe('conversion React Flow', () => {
  test('groupes avant enfants', () => {
    const { nodes } = versReactFlow(exemple(), [])
    expect(nodes.findIndex((n) => n.id === 'g')).toBeLessThan(nodes.findIndex((n) => n.id === 'a'))
  })

  test('enfant : position relative au groupe', () => {
    const { nodes } = versReactFlow(exemple(), [])
    const a = nodes.find((n) => n.id === 'a')!
    expect(a.parentId).toBe('g')
    expect(a.position).toEqual({ x: 50, y: 40 })
    expect(nodes.find((n) => n.id === 'b')!.position).toEqual({ x: 400, y: 100 })
  })

  test('positionAbsolue inverse la conversion', () => {
    expect(positionAbsolue(exemple(), 'a', { x: 50, y: 40 })).toEqual({ x: 100, y: 100 })
    expect(positionAbsolue(exemple(), 'b', { x: 1, y: 2 })).toEqual({ x: 1, y: 2 })
  })

  test('handles = cotes du lien', () => {
    const { edges } = versReactFlow(exemple(), [])
    expect(edges[0]).toMatchObject({ source: 'a', target: 'b', sourceHandle: 'bas', targetHandle: 'haut', type: 'flux' })
  })

  test('handles par défaut selon la position relative', () => {
    const { edges } = versReactFlow(exemple(), [])
    expect(edges[1]).toMatchObject({ sourceHandle: 'bas', targetHandle: 'haut' }) // c sous b
    expect(edges[2]).toMatchObject({ sourceHandle: 'droite', targetHandle: 'gauche' }) // b à droite de a
  })

  test('branches : couleur héritée de la case de départ, attaches horizontales', () => {
    const s: Schema = {
      format: 'esquisse', version: 1, titre: '',
      noeuds: [
        { id: 'i', type: 'idee', texte: 'I', couleur: 'vert', position: { x: 0, y: 0 } },
        { id: 'b1', type: 'branche', texte: 'B1', position: { x: 200, y: -300 } },
        { id: 'b2', type: 'branche', texte: 'B2', position: { x: 400, y: -300 }, couleur: 'rouge' },
        { id: 'b3', type: 'branche', texte: 'B3', position: { x: 600, y: -300 } },
      ],
      liens: [
        { id: 'l1', de: 'i', vers: 'b1', nature: 'branche' },
        { id: 'l2', de: 'b1', vers: 'b2', nature: 'branche' },
        { id: 'l3', de: 'b2', vers: 'b3', nature: 'branche' },
      ],
    }
    const { nodes, edges } = versReactFlow(s, [])
    expect(edges[0]).toMatchObject({ type: 'branche', sourceHandle: 'droite', targetHandle: 'gauche' })
    expect(edges[0].data!.couleur).toBe('vert')
    expect(edges[2].data!.couleur).toBe('rouge')
    expect(nodes.find((n) => n.id === 'b1')!.data.couleur).toBe('vert')
    expect(nodes.find((n) => n.id === 'i')!.width).toBe(150)
  })

  test('branche : largeur = texte mesuré + marges', () => {
    const s: Schema = {
      format: 'esquisse', version: 1, titre: '',
      noeuds: [{ id: 'b', type: 'branche', texte: 'Irritant 2', position: { x: 0, y: 0 } }, { id: 'v', type: 'branche', texte: '', position: { x: 0, y: 50 } }],
      liens: [],
    }
    const { nodes } = versReactFlow(s, [], (t) => t.length * 6)
    expect(nodes[0].width).toBe(60 + 16)
    expect(nodes[1].width).toBe(40)
  })

  test('sélection et données d’origine', () => {
    const { nodes, edges } = versReactFlow(exemple(), ['b', 'l2'])
    expect(nodes.find((n) => n.id === 'b')!.selected).toBe(true)
    expect(nodes.find((n) => n.id === 'a')!.selected).toBe(false)
    expect(edges[1].selected).toBe(true)
    expect(nodes.find((n) => n.id === 'b')!.data.noeud.texte).toBe('B')
  })
})

describe('répartition des points d\'attache', () => {
  const schema = (): Schema => ({
    format: 'esquisse', version: 1, titre: 'T',
    noeuds: [
      { id: 'a', type: 'etape', texte: 'A', position: { x: 0, y: 0 } },
      { id: 'b', type: 'etape', texte: 'B', position: { x: 0, y: 300 } },
      { id: 'c', type: 'etape', texte: 'C', position: { x: 200, y: 400 } },
    ],
    liens: [
      { id: 'l1', de: 'a', vers: 'b' },
      { id: 'l2', de: 'b', vers: 'a' },
      { id: 'l3', de: 'a', vers: 'c' },
    ],
  })

  test('un lien seul sur son côté reste au milieu', () => {
    const { edges } = versReactFlow(schema(), [])
    expect(edges.find((e) => e.id === 'l3')!.data!.decalage?.vers ?? 0).toBe(0)
  })

  test('aller et retour entre deux cases : deux traits distincts et parallèles', () => {
    const { edges } = versReactFlow(schema(), [])
    const l1 = edges.find((e) => e.id === 'l1')!.data!.decalage!
    const l2 = edges.find((e) => e.id === 'l2')!.data!.decalage!
    // Même ordre aux deux bouts : l1 à gauche de l2 sur A comme sur B, donc pas de croisement.
    expect(l1.de).toBeLessThan(l2.vers)
    expect(l1.vers).toBeLessThan(l2.de)
  })

  test('côté partagé : attaches triées selon la position de l\'autre case', () => {
    const { edges } = versReactFlow(schema(), [])
    const d = (id: string) => edges.find((e) => e.id === id)!.data!.decalage!.de
    expect(d('l1')).toBeLessThan(d('l3'))
  })
})
