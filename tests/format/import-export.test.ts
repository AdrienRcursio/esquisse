import { describe, expect, test } from 'vitest'
import { exporterSchema, importerSchema, nouveauSchema, natureDe, validerSchema } from '../../src/format'

const base = () => ({
  format: 'esquisse',
  version: 1,
  titre: 'Test',
  noeuds: [
    { id: 'n1', type: 'debut', texte: 'Début' },
    { id: 'n2', type: 'etape', texte: 'Étape' },
    { id: 'n3', type: 'decision', texte: 'OK ?' },
    { id: 'n4', type: 'fin', texte: 'Fin' },
    { id: 'g1', type: 'groupe', texte: 'Groupe' },
    { id: 'e1', type: 'entite', texte: 'Client', champs: [{ nom: 'nom' }, { nom: 'email' }] },
    { id: 'e2', type: 'entite', texte: 'Commande', champs: [{ nom: 'numero' }] },
  ] as any[],
  liens: [
    { id: 'l1', de: 'n1', vers: 'n2' },
    { id: 'l2', de: 'n2', vers: 'n3' },
  ] as any[],
})

function erreurs(brut: unknown): string[] {
  const r = validerSchema(brut)
  expect(r.ok).toBe(false)
  return r.ok ? [] : r.erreurs
}

function contientId(errs: string[], id: string) {
  expect(errs.some((e) => e.includes(id))).toBe(true)
}

describe('import-export', () => {
  test("l'exemple de référence du format (docs/FORMAT.md) est valide", () => {
    const exemple = {
      format: 'esquisse', version: 1, titre: 'Traitement des commandes',
      description: 'Brouillon AS-IS, atelier du 23/11',
      noeuds: [
        { id: 'n1', type: 'debut', texte: 'Commande reçue' },
        { id: 'n2', type: 'etape', texte: 'Vérifier le stock', acteur: 'ADV', statut: 'a-valider', commentaire: 'Fait sur Excel ?' },
        { id: 'n3', type: 'decision', texte: 'En stock ?' },
        { id: 'n4', type: 'fin', texte: 'Commande expédiée' },
        { id: 'n5', type: 'note', texte: 'Point à creuser : délais fournisseurs' },
      ],
      liens: [
        { id: 'l1', de: 'n1', vers: 'n2' },
        { id: 'l2', de: 'n2', vers: 'n3' },
        { id: 'l3', de: 'n3', vers: 'n4', texte: 'Oui' },
      ],
    }
    expect(validerSchema(exemple).ok).toBe(true)
  })

  test('aller-retour conserve les champs inconnus', () => {
    const x: any = base()
    x.perso = 1
    x.noeuds[0].perso = 1
    x.noeuds[5].champs[0].perso = 1
    x.liens[0].perso = 1
    const r = importerSchema(JSON.stringify(x))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(JSON.parse(exporterSchema(r.valeur))).toEqual(x)
  })

  test('texte absent devient vide', () => {
    const x: any = base()
    delete x.noeuds[1].texte
    const r = importerSchema(JSON.stringify(x))
    expect(r.ok && r.valeur.noeuds[1].texte).toBe('')
  })

  test('accepte un BOM', () => {
    expect(importerSchema('﻿' + JSON.stringify(base())).ok).toBe(true)
  })

  test('extrait le bloc json entouré de texte', () => {
    const t = 'Voici le schéma :\n```json\n' + JSON.stringify(base()) + '\n```\nBonne journée'
    expect(importerSchema(t).ok).toBe(true)
  })

  test('JSON mal formé : erreur lisible', () => {
    const r = importerSchema('{ "format": "esquisse", }')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erreurs[0].startsWith('JSON illisible')).toBe(true)
  })

  test('format ou version incorrects', () => {
    const x: any = base(); x.format = 'autre'
    expect(erreurs(x).length).toBeGreaterThan(0)
    const y: any = base(); y.version = 2
    expect(erreurs(y).length).toBeGreaterThan(0)
  })

  test('id en double', () => {
    const x = base(); x.noeuds.push({ id: 'n2', type: 'etape', texte: 'x' })
    contientId(erreurs(x), 'n2')
  })

  test('type inconnu', () => {
    const x = base(); x.noeuds.push({ id: 'z9', type: 'trapeze', texte: '' })
    contientId(erreurs(x), 'z9')
  })

  test('statut inconnu', () => {
    const x = base(); x.noeuds[1].statut = 'peut-etre'
    contientId(erreurs(x), 'n2')
  })

  test('lien vers un nœud inconnu', () => {
    const x = base(); x.liens.push({ id: 'l9', de: 'n1', vers: 'inconnu' })
    contientId(erreurs(x), 'l9')
  })

  test('parent inconnu, non-groupe, ou porté par un groupe', () => {
    const a = base(); a.noeuds[1].parent = 'zz'; contientId(erreurs(a), 'n2')
    const b = base(); b.noeuds[1].parent = 'n3'; contientId(erreurs(b), 'n2')
    const c = base(); c.noeuds.push({ id: 'g2', type: 'groupe', texte: '', parent: 'g1' }); contientId(erreurs(c), 'g2')
  })

  test('lien depuis ou vers un groupe', () => {
    const x = base(); x.liens.push({ id: 'l9', de: 'n2', vers: 'g1' })
    contientId(erreurs(x), 'l9')
  })

  test('flux vers une note ou une entité', () => {
    const x = base(); x.noeuds.push({ id: 'n9', type: 'note', texte: '' }); x.liens.push({ id: 'l9', de: 'n2', vers: 'n9' })
    contientId(erreurs(x), 'l9')
    const y = base(); y.liens.push({ id: 'l8', de: 'n2', vers: 'e1' })
    contientId(erreurs(y), 'l8')
  })

  test('relation : deux entités et une cardinalité valide', () => {
    const ok = base(); ok.liens.push({ id: 'r1', de: 'e1', vers: 'e2', nature: 'relation', cardinalite: '1-N' })
    expect(validerSchema(ok).ok).toBe(true)
    const a = base(); a.liens.push({ id: 'r2', de: 'n2', vers: 'e2', nature: 'relation', cardinalite: '1-N' })
    contientId(erreurs(a), 'r2')
    const b = base(); b.liens.push({ id: 'r3', de: 'e1', vers: 'e2', nature: 'relation' })
    contientId(erreurs(b), 'r3')
  })

  test('données : sens et direction', () => {
    const ok = base()
    ok.liens.push({ id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['nom'] })
    ok.liens.push({ id: 'd2', de: 'n3', vers: 'e2', nature: 'donnees', sens: 'ecriture' })
    expect(validerSchema(ok).ok).toBe(true)
    const a = base(); a.liens.push({ id: 'd3', de: 'e1', vers: 'n2', nature: 'donnees' })
    contientId(erreurs(a), 'd3')
    const b = base(); b.liens.push({ id: 'd4', de: 'n2', vers: 'e1', nature: 'donnees', sens: 'lecture' })
    contientId(erreurs(b), 'd4')
    const c = base(); c.liens.push({ id: 'd5', de: 'e1', vers: 'n1', nature: 'donnees', sens: 'lecture' })
    contientId(erreurs(c), 'd5')
  })

  test('données : champ absent de l’entité', () => {
    const x = base(); x.liens.push({ id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['age'] })
    contientId(erreurs(x), 'd1')
  })

  test('champ vide ou en double dans une entité', () => {
    const a = base(); a.noeuds[5].champs.push({ nom: 'nom' }); contientId(erreurs(a), 'e1')
    const b = base(); b.noeuds[5].champs.push({ nom: ' ' }); contientId(erreurs(b), 'e1')
  })

  test('champs malformés d’une entité : erreur, jamais d’exception', () => {
    for (const champs of ['abc', [null], [42]]) {
      const x: any = base()
      x.noeuds[5].champs = champs
      x.liens.push({ id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['nom'] })
      expect(() => validerSchema(x)).not.toThrow()
      contientId(erreurs(x), 'e1')
    }
  })

  test('JSON dont un texte contient des ``` : importable', () => {
    const x: any = base()
    x.noeuds[1].texte = 'voir ```code```'
    expect(importerSchema(JSON.stringify(x)).ok).toBe(true)
    expect(importerSchema('Résultat :\n' + JSON.stringify(x, null, 2) + '\nFin.').ok).toBe(true)
  })

  test('couleur inconnue : pas une erreur', () => {
    const x = base(); x.noeuds[1].couleur = 'fuchsia'
    expect(validerSchema(x).ok).toBe(true)
  })

  test('rassemble toutes les erreurs', () => {
    const x = base(); x.noeuds[1].statut = 'x'; x.liens.push({ id: 'l9', de: 'n1', vers: 'zz' })
    expect(erreurs(x).length).toBeGreaterThanOrEqual(2)
  })

  test('nouveauSchema et natureDe', () => {
    const s = nouveauSchema('Mon schéma')
    expect(s).toEqual({ format: 'esquisse', version: 1, titre: 'Mon schéma', noeuds: [], liens: [] })
    expect(natureDe({ id: 'l', de: 'a', vers: 'b' })).toBe('flux')
  })
})
