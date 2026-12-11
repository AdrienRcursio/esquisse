import { describe, expect, test } from 'vitest'
import { connecter, exporterSchema, importerSchema, texteClaude, validerSchema, type Schema } from '../../src/format'

function exemple(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'Orders',
    noeuds: [
      { id: 'n1', type: 'debut', texte: 'Order received' },
      { id: 'n2', type: 'etape', texte: 'Check stock', acteur: 'Sales', statut: 'a-valider', commentaire: 'Done in Excel?' },
      { id: 'n3', type: 'decision', texte: 'In stock?' },
      { id: 'n4', type: 'fin', texte: 'Order shipped' },
      { id: 'n5', type: 'etape', texte: 'Order from supplier', statut: 'rejetee' },
      { id: 'n6', type: 'etape', texte: 'Isolated step' },
      { id: 'nt', type: 'note', texte: 'Supplier lead times' },
      { id: 'e1', type: 'entite', texte: 'Product', champs: [{ nom: 'ref', type: 'montant' }] },
      { id: 'e2', type: 'entite', texte: 'Order', champs: [{ nom: 'status' }] },
      { id: 'i1', type: 'idee', texte: 'Ideas' },
      { id: 'b1', type: 'branche', texte: 'Automate' },
    ],
    liens: [
      { id: 'l1', de: 'n1', vers: 'n2' },
      { id: 'l2', de: 'n2', vers: 'n3' },
      { id: 'l3', de: 'n3', vers: 'n4', texte: 'Yes' },
      { id: 'l4', de: 'n3', vers: 'n5', texte: 'No' },
      { id: 'l5', de: 'n5', vers: 'n2' },
      { id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture' },
      { id: 'd2', de: 'n2', vers: 'e2', nature: 'donnees', sens: 'ecriture', champs: ['status'] },
      { id: 'r1', de: 'e2', vers: 'e1', nature: 'relation', cardinalite: '1-N' },
      { id: 'm1', de: 'i1', vers: 'b1', nature: 'branche' },
    ],
  }
}

const accents = /[À-ÿ]/

describe('validation en anglais', () => {
  test('erreurs de structure', () => {
    const r = validerSchema({ format: 'x' }, 'en')
    expect(!r.ok && r.erreurs).toContain('The "format" field must be "esquisse".')
    expect(!r.ok && r.erreurs.join(' ')).not.toMatch(accents)
  })

  test('JSON illisible : aucun caractère accentué', () => {
    const r = importerSchema('{pas du json', 'en')
    expect(r.ok).toBe(false)
    expect(!r.ok && r.erreurs[0]).toMatch(/^Unreadable JSON: /)
  })

  test('erreurs de nœuds et de liens', () => {
    const s: any = exemple()
    s.noeuds.push({ id: 'n1', type: 'etape', texte: '' }, { id: 'x', type: 'zz', texte: '' })
    s.liens.push({ id: 'bad', de: 'n1', vers: 'e1' }, { id: 'nr', de: 'e1', vers: 'e2', nature: 'relation' })
    const r = validerSchema(s, 'en')
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.erreurs).toContain('Duplicate id: "n1".')
    expect(r.erreurs.join('\n')).not.toMatch(accents)
    expect(r.erreurs.length).toBeGreaterThanOrEqual(4)
  })

  test('connecter refuse en anglais', () => {
    const r = connecter(exemple(), 'n1', 'n1', undefined, 'en')
    expect(!r.ok && r.erreurs[0]).toBe('A box cannot be linked to itself.')
  })

  test('français par défaut, inchangé', () => {
    const r = validerSchema({ format: 'x' })
    expect(!r.ok && r.erreurs).toContain('Le champ "format" doit valoir "esquisse".')
  })
})

describe('texte pour Claude en anglais', () => {
  const t = texteClaude(exemple(), 'en')

  test('sections et libellés', () => {
    for (const s of ['## Steps', '## Outside the flow', '## Data model', '## Mind maps', '## Notes', '## Hypotheses', '## JSON diagram',
      'Data in:', 'Data out:', 'back to 2', 'start', 'actor: Sales', 'hypothesis to validate', 'all fields', 'Relationships:', '(amount)', 'To validate: Check stock'])
      expect(t, s).toContain(s)
  })

  test('aucun mot français hors contenu saisi', () => {
    const horsJson = t.slice(0, t.indexOf('## JSON diagram'))
    expect(horsJson).not.toMatch(accents)
  })

  test('JSON intact', () => {
    expect(t).toContain(exporterSchema(exemple()))
  })
})

test('ouvrir puis exporter ne dépend pas de la langue', () => {
  const json = exporterSchema(exemple())
  const r = importerSchema(json, 'en')
  expect(r.ok && exporterSchema(r.valeur)).toBe(json)
})
