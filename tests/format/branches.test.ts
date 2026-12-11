import { describe, expect, test } from 'vitest'
import {
  ajouterBranche, connecter, supprimerElements, tailleDe, validerSchema, type Schema,
} from '../../src/format'

function carte(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'Idées',
    noeuds: [
      { id: 'i', type: 'idee', texte: 'Atelier', couleur: 'vert', position: { x: 0, y: 0 } },
      { id: 'b1', type: 'branche', texte: 'Irritants', position: { x: 220, y: -40 } },
      { id: 'b2', type: 'branche', texte: 'Ressaisies', position: { x: 400, y: -40 } },
      { id: 'b3', type: 'branche', texte: 'Outils', position: { x: 220, y: 40 } },
      { id: 'e', type: 'etape', texte: 'Saisir', position: { x: 0, y: 300 } },
      { id: 'g', type: 'groupe', texte: 'G', position: { x: 0, y: 500 }, taille: { l: 200, h: 100 } },
    ],
    liens: [
      { id: 'l1', de: 'i', vers: 'b1', nature: 'branche' },
      { id: 'l2', de: 'b1', vers: 'b2', nature: 'branche' },
      { id: 'l3', de: 'i', vers: 'b3', nature: 'branche' },
    ],
  }
}

const erreursDe = (s: unknown) => { const r = validerSchema(s); return r.ok ? [] : r.erreurs }

describe('cartes mentales', () => {
  test('une carte valide', () => {
    expect(validerSchema(carte()).ok).toBe(true)
  })

  test('une branche peut partir d’une étape ou d’une entité', () => {
    const s = carte()
    s.noeuds.push({ id: 'b4', type: 'branche', texte: 'Remarque' })
    s.liens.push({ id: 'l4', de: 'e', vers: 'b4', nature: 'branche' })
    expect(validerSchema(s).ok).toBe(true)
  })

  test('lien branche vers autre chose qu’une branche : refusé', () => {
    const s = carte()
    s.liens.push({ id: 'l9', de: 'i', vers: 'e', nature: 'branche' })
    expect(erreursDe(s).some((e) => e.includes('l9'))).toBe(true)
  })

  test('lien branche depuis un groupe : refusé', () => {
    const s = carte()
    s.noeuds.push({ id: 'b4', type: 'branche', texte: 'x' })
    s.liens.push({ id: 'l9', de: 'g', vers: 'b4', nature: 'branche' })
    expect(erreursDe(s).some((e) => e.includes('l9'))).toBe(true)
  })

  test('une branche a au plus un parent', () => {
    const s = carte()
    s.liens.push({ id: 'l9', de: 'b3', vers: 'b2', nature: 'branche' })
    expect(erreursDe(s).some((e) => e.includes('b2'))).toBe(true)
  })

  test('cycle de branches refusé', () => {
    const s: Schema = {
      format: 'esquisse', version: 1, titre: '',
      noeuds: [{ id: 'a', type: 'branche', texte: 'a' }, { id: 'b', type: 'branche', texte: 'b' }],
      liens: [{ id: 'l1', de: 'a', vers: 'b', nature: 'branche' }, { id: 'l2', de: 'b', vers: 'a', nature: 'branche' }],
    }
    expect(erreursDe(s).some((e) => e.includes('cycle'))).toBe(true)
  })

  test('flux depuis une idée ou une branche : refusé', () => {
    const s = carte()
    s.liens.push({ id: 'l9', de: 'b1', vers: 'e' })
    expect(erreursDe(s).some((e) => e.includes('l9'))).toBe(true)
  })

  test('connecter vers une branche crée un lien branche', () => {
    const s = carte()
    s.noeuds.push({ id: 'b4', type: 'branche', texte: 'x' })
    const r = connecter(s, 'e', 'b4')
    expect(r.ok && r.valeur.schema.liens.at(-1)).toMatchObject({ de: 'e', vers: 'b4', nature: 'branche' })
  })

  test('ajouterBranche enfant : à droite du parent, sous les enfants existants', () => {
    const { schema, id } = ajouterBranche(carte(), 'i', 'enfant')
    const n = schema.noeuds.find((x) => x.id === id)!
    expect(n).toMatchObject({ type: 'branche', texte: '' })
    expect(schema.liens.at(-1)).toMatchObject({ de: 'i', vers: id, nature: 'branche' })
    const i = schema.noeuds[0], b3 = schema.noeuds[3]
    expect(n.position!.x).toBeGreaterThan(i.position!.x + tailleDe(i).l)
    expect(n.position!.y).toBeGreaterThanOrEqual(b3.position!.y + tailleDe(b3).h)
    expect(validerSchema(schema).ok).toBe(true)
  })

  test('ajouterBranche sœur : même parent, juste en dessous', () => {
    const { schema, id } = ajouterBranche(carte(), 'b2', 'soeur')
    expect(schema.liens.at(-1)).toMatchObject({ de: 'b1', vers: id, nature: 'branche' })
    const n = schema.noeuds.find((x) => x.id === id)!
    expect(n.position!.x).toBe(400)
    expect(n.position!.y).toBeGreaterThan(-40)
    expect(validerSchema(schema).ok).toBe(true)
  })

  test('ajouterBranche sœur d’une case qui n’est pas une branche : enfant', () => {
    const { schema, id } = ajouterBranche(carte(), 'e', 'soeur')
    expect(schema.liens.at(-1)).toMatchObject({ de: 'e', vers: id })
  })

  test('supprimer une case supprime ses branches descendantes', () => {
    const s = supprimerElements(carte(), ['b1'])
    expect(s.noeuds.map((n) => n.id)).toEqual(['i', 'b3', 'e', 'g'])
    expect(s.liens.map((l) => l.id)).toEqual(['l3'])
    const t = supprimerElements(carte(), ['i'])
    expect(t.noeuds.map((n) => n.id)).toEqual(['e', 'g'])
  })

  test('taille d’une branche selon son texte', () => {
    const court = tailleDe({ id: 'x', type: 'branche', texte: 'A' })
    const long = tailleDe({ id: 'x', type: 'branche', texte: 'Un texte de branche assez long' })
    expect(court.l).toBeLessThan(long.l)
    expect(long.l).toBeLessThanOrEqual(260)
  })
})
