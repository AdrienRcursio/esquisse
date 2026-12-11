import { describe, expect, test } from 'vitest'
import { rangerParCouloir, tailleDe, type Noeud, type Schema } from '../../src/format'
import { versReactFlow } from '../../src/editeur/conversion'

// Deux couloirs empilés (g1 en haut, g2 en bas), dessinés en désordre, plus une case hors couloir.
function couloirs(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'T',
    noeuds: [
      { id: 'g2', type: 'groupe', texte: 'Bas', position: { x: 0, y: 500 }, taille: { l: 900, h: 300 } },
      { id: 'g1', type: 'groupe', texte: 'Haut', position: { x: 0, y: 0 }, taille: { l: 900, h: 300 } },
      { id: 'a', type: 'debut', texte: 'A', parent: 'g1', position: { x: 700, y: 150 } },
      { id: 'b', type: 'etape', texte: 'B', parent: 'g1', position: { x: 50, y: 40 } },
      { id: 'c', type: 'decision', texte: 'C', parent: 'g1', position: { x: 400, y: 100 } },
      { id: 'd', type: 'etape', texte: 'D', parent: 'g2', position: { x: 600, y: 520 } },
      { id: 'e', type: 'fin', texte: 'E', parent: 'g2', position: { x: 100, y: 700 } },
      { id: 'h', type: 'etape', texte: 'Hors', position: { x: 300, y: 300 } },
    ],
    liens: [
      { id: 'l1', de: 'a', vers: 'b' },
      { id: 'l2', de: 'b', vers: 'c' },
      { id: 'l3', de: 'c', vers: 'd', cote_de: 'droite', cote_vers: 'gauche' },
      { id: 'l4', de: 'd', vers: 'e' },
    ],
  }
}

const par = (s: Schema, id: string) => s.noeuds.find((n) => n.id === id)!
const boite = (n: Noeud) => ({ ...n.position!, ...tailleDe(n) })

describe('rangerParCouloir', () => {
  test('couloirs empilés dans leur ordre vertical, sans chevauchement, de même largeur', () => {
    const s = rangerParCouloir(couloirs())
    const g1 = boite(par(s, 'g1')), g2 = boite(par(s, 'g2'))
    expect(g1.y + g1.h).toBeLessThanOrEqual(g2.y)
    expect(g1.x).toBe(g2.x)
    expect(g1.l).toBe(g2.l)
  })

  test('chaque case reste dans son couloir', () => {
    const s = rangerParCouloir(couloirs())
    for (const n of s.noeuds.filter((m) => m.parent)) {
      const c = boite(n), g = boite(par(s, n.parent!))
      expect(c.x).toBeGreaterThanOrEqual(g.x)
      expect(c.y).toBeGreaterThanOrEqual(g.y)
      expect(c.x + c.l).toBeLessThanOrEqual(g.x + g.l)
      expect(c.y + c.h).toBeLessThanOrEqual(g.y + g.h)
    }
  })

  test('dans un couloir, les cases suivent les flèches de gauche à droite', () => {
    const s = rangerParCouloir(couloirs())
    expect(par(s, 'a').position!.x).toBeLessThan(par(s, 'b').position!.x)
    expect(par(s, 'b').position!.x).toBeLessThan(par(s, 'c').position!.x)
    expect(par(s, 'd').position!.x).toBeLessThan(par(s, 'e').position!.x)
  })

  test('case hors couloir placée sous le dernier couloir', () => {
    const s = rangerParCouloir(couloirs())
    const g2 = boite(par(s, 'g2'))
    expect(par(s, 'h').position!.y).toBeGreaterThanOrEqual(g2.y + g2.h)
  })

  test('les côtés imposés des flèches sont libérés, textes et liens inchangés', () => {
    const avant = couloirs()
    const s = rangerParCouloir(avant)
    expect(s.liens.find((l) => l.id === 'l3')!.cote_de).toBeUndefined()
    expect(s.liens.map((l) => [l.id, l.de, l.vers])).toEqual(avant.liens.map((l) => [l.id, l.de, l.vers]))
    expect(s.noeuds.map((n) => [n.id, n.texte, n.parent])).toEqual(avant.noeuds.map((n) => [n.id, n.texte, n.parent]))
  })
})

describe('cases sans flèche dans leur couloir', () => {
  // Couloir de validations au-dessus : ses cases ne sont reliées qu'à d'autres couloirs.
  function avecValidations(): Schema {
    const s = couloirs()
    s.noeuds.push(
      { id: 'g0', type: 'groupe', texte: 'Validations', position: { x: 0, y: -400 }, taille: { l: 900, h: 300 } },
      { id: 'v1', type: 'etape', texte: 'V1', parent: 'g0', position: { x: 10, y: -380 } },
      { id: 'v2', type: 'etape', texte: 'V2', parent: 'g0', position: { x: 10, y: -200 } },
    )
    s.liens.push({ id: 'l5', de: 'c', vers: 'v1' }, { id: 'l6', de: 'v2', vers: 'a' })
    return s
  }

  test('alignées sur une ligne, au-dessus de la case à laquelle elles sont reliées', () => {
    const s = rangerParCouloir(avecValidations())
    const v1 = par(s, 'v1').position!, v2 = par(s, 'v2').position!
    expect(v1.y).toBe(v2.y)
    expect(v2.x).toBeLessThan(v1.x)
    expect(Math.abs(v1.x + tailleDe(par(s, 'v1')).l / 2 - (par(s, 'c').position!.x + tailleDe(par(s, 'c')).l / 2))).toBeLessThan(5)
    expect(boite(par(s, 'g0')).h).toBeLessThan(2 * tailleDe(par(s, 'v1')).h + 60)
  })
})

describe('côtés par défaut entre couloirs empilés', () => {
  test('une flèche vers le couloir du dessous part par le bas et arrive par le haut', () => {
    const s = rangerParCouloir(couloirs())
    const { edges } = versReactFlow(s, [])
    const l3 = edges.find((e) => e.id === 'l3')!
    expect([l3.sourceHandle, l3.targetHandle]).toEqual(['bas', 'haut'])
  })
})
