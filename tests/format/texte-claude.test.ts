import { describe, expect, test } from 'vitest'
import { exporterSchema, importerSchema, texteClaude, type Schema } from '../../src/format'

function exemple(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'Commandes', description: 'Brouillon AS-IS',
    noeuds: [
      { id: 'n1', type: 'debut', texte: 'Commande reçue' },
      { id: 'n2', type: 'etape', texte: 'Vérifier le stock', acteur: 'ADV', statut: 'a-valider', commentaire: 'Fait sur Excel ?', parent: 'g1' },
      { id: 'n3', type: 'decision', texte: 'En stock ?' },
      { id: 'n4', type: 'fin', texte: 'Commande expédiée' },
      { id: 'n5', type: 'etape', texte: 'Commander au fournisseur', statut: 'rejetee' },
      { id: 'n6', type: 'etape', texte: 'Étape isolée' },
      { id: 'nt', type: 'note', texte: 'Délais fournisseurs' },
      { id: 'g1', type: 'groupe', texte: 'Logistique' },
      { id: 'e1', type: 'entite', texte: 'Produit', champs: [{ nom: 'reference', type: 'texte', description: 'Code article' }, { nom: 'quantite', type: 'nombre' }, { nom: 'emplacement' }] },
      { id: 'e2', type: 'entite', texte: 'Commande', champs: [{ nom: 'statut' }] },
    ],
    liens: [
      { id: 'l1', de: 'n1', vers: 'n2' },
      { id: 'l2', de: 'n2', vers: 'n3' },
      { id: 'l3', de: 'n3', vers: 'n4', texte: 'Oui' },
      { id: 'l4', de: 'n3', vers: 'n5', texte: 'Non' },
      { id: 'l5', de: 'n5', vers: 'n2' },
      { id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['reference', 'quantite'] },
      { id: 'd2', de: 'n2', vers: 'e2', nature: 'donnees', sens: 'ecriture' },
      { id: 'r1', de: 'e2', vers: 'e1', nature: 'relation', cardinalite: '1-N' },
    ],
  }
}

describe('texte pour Claude', () => {
  const t = texteClaude(exemple())

  test('titre et description', () => {
    expect(t.startsWith('# Commandes\n\nBrouillon AS-IS\n')).toBe(true)
  })

  test("numérote dans l'ordre du flux", () => {
    expect(t).toContain('1. **Commande reçue** _(début)_')
    expect(t).toContain('2. **Vérifier le stock** _(étape · acteur : ADV · groupe : Logistique · hypothèse à valider)_')
    expect(t).toContain('3. **En stock ?** _(décision)_')
    expect(t).toContain('4. **Commande expédiée** _(fin)_')
    expect(t).toContain('5. **Commander au fournisseur** _(étape · hypothèse rejetée)_')
    expect(t).toContain('   - → 2\n2.')
  })

  test('décision : si Oui → / si Non →', () => {
    expect(t).toContain('   - si Oui → 4\n   - si Non → 5')
  })

  test('boucle : retour à', () => {
    expect(t).toContain('5. **Commander au fournisseur** _(étape · hypothèse rejetée)_\n   - retour à 2')
  })

  test('données en entrée et en sortie avec champs', () => {
    expect(t).toContain('   - Données en entrée : Produit (reference, quantite)')
  })

  test('lien donnees sans champs : (tous les champs)', () => {
    expect(t).toContain('   - Données en sortie : Commande (tous les champs)')
  })

  test('nœud non atteint : section Hors flux', () => {
    expect(t).toContain('## Hors flux\n- **Étape isolée** _(étape)_')
  })

  test('modèle de données et relations', () => {
    expect(t).toContain('### Produit\n- reference (texte) : Code article\n- quantite (nombre)\n- emplacement\n')
    expect(t).toContain('Relations :\n- Commande 1-N Produit')
  })

  test('notes', () => {
    expect(t).toContain('## Notes\n- Délais fournisseurs')
  })

  test('hypothèses listées avec commentaire', () => {
    expect(t).toContain('## Hypothèses\n- À valider : Vérifier le stock — Fait sur Excel ?\n- Rejetée : Commander au fournisseur')
  })

  test('se termine par le JSON du schéma', () => {
    expect(t.endsWith('## Schéma JSON\n```json\n' + exporterSchema(exemple()) + '\n```\n')).toBe(true)
  })

  test('deux appels donnent le même texte', () => {
    expect(texteClaude(exemple())).toBe(t)
  })

  test('sans début : part des nœuds sans entrée', () => {
    const s = exemple()
    s.noeuds = s.noeuds.filter((n) => n.id !== 'n1' && n.id !== 'n6')
    s.liens = s.liens.filter((l) => l.id !== 'l1' && l.id !== 'l5')
    const r = texteClaude(s)
    expect(r).toContain('1. **Vérifier le stock**')
    expect(r).not.toContain('## Hors flux')
  })

  test('sans début et en boucle : le flux reste numéroté', () => {
    const s = exemple()
    s.noeuds = s.noeuds.filter((n) => n.id !== 'n1' && n.id !== 'n6')
    s.liens = s.liens.filter((l) => l.id !== 'l1')
    const r = texteClaude(s)
    expect(r).toContain('1. **Vérifier le stock**')
    expect(r).toContain('retour à 1')
    expect(r).not.toContain('## Hors flux')
  })

  test('texte multi-ligne et | nettoyés', () => {
    const s = exemple()
    s.noeuds[0].texte = 'Commande\nreçue | web'
    expect(texteClaude(s)).toContain('1. **Commande reçue / web** _(début)_')
  })

  test('un ``` dans un texte ne casse pas le bloc JSON (texte réimportable)', () => {
    const s = exemple()
    s.noeuds[6].texte = 'Exemple : ```json``` et ````'
    const r = texteClaude(s)
    expect(r).toContain('`````json\n')
    const re = importerSchema(r)
    expect(re.ok).toBe(true)
    if (re.ok) expect(re.valeur).toEqual(s)
  })

  test('cartes mentales en listes imbriquées', () => {
    const s = exemple()
    s.noeuds.push(
      { id: 'i', type: 'idee', texte: 'Atelier ADV' },
      { id: 'b1', type: 'branche', texte: 'Irritants' },
      { id: 'b2', type: 'branche', texte: 'Ressaisies\nExcel' },
      { id: 'b3', type: 'branche', texte: 'Outils' },
      { id: 'b4', type: 'branche', texte: 'Demander au client' },
    )
    s.liens.push(
      { id: 'm1', de: 'i', vers: 'b1', nature: 'branche' },
      { id: 'm2', de: 'b1', vers: 'b2', nature: 'branche' },
      { id: 'm3', de: 'i', vers: 'b3', nature: 'branche' },
      { id: 'm4', de: 'n2', vers: 'b4', nature: 'branche' },
    )
    const r = texteClaude(s)
    expect(r).toContain('## Cartes mentales\n- **Vérifier le stock**\n  - Demander au client\n- **Atelier ADV**\n  - Irritants\n    - Ressaisies Excel\n  - Outils\n')
    expect(r).not.toContain('## Hors flux\n- **Atelier')
  })

  test('sections vides omises', () => {
    const s: Schema = { format: 'esquisse', version: 1, titre: 'Vide', noeuds: [{ id: 'a', type: 'etape', texte: 'A' }], liens: [] }
    const r = texteClaude(s)
    expect(r).not.toContain('## Hors flux')
    expect(r).not.toContain('## Modèle de données')
    expect(r).not.toContain('## Notes')
    expect(r).not.toContain('## Hypothèses')
  })
})
