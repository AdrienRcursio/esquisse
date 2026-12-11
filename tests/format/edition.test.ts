import { describe, expect, test } from 'vitest'
import {
  ajouterChamp, ajouterNoeud, assainir, libererCotes, connecter, deplacerNoeuds, dupliquer, genererId, importerEntites,
  modifierLien, modifierNoeud, renommerChamp, supprimerChamp, supprimerElements, validerSchema,
  type Schema,
} from '../../src/format'

function base(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'T',
    noeuds: [
      { id: 'n1', type: 'debut', texte: 'Début' },
      { id: 'n2', type: 'etape', texte: 'Étape', parent: 'g1', position: { x: 10, y: 10 } },
      { id: 'n3', type: 'fin', texte: 'Fin' },
      { id: 'g1', type: 'groupe', texte: 'Groupe' },
      { id: 'e1', type: 'entite', texte: 'Client', champs: [{ nom: 'nom' }, { nom: 'email' }] },
      { id: 'e2', type: 'entite', texte: 'Commande', champs: [{ nom: 'numero' }] },
    ],
    liens: [
      { id: 'l1', de: 'n1', vers: 'n2' },
      { id: 'l2', de: 'n2', vers: 'n3' },
      { id: 'd1', de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['nom', 'email'] },
      { id: 'r1', de: 'e1', vers: 'e2', nature: 'relation', cardinalite: '1-N' },
    ],
  }
}

const valide = (s: Schema) => expect(validerSchema(s)).toMatchObject({ ok: true })

describe('edition', () => {
  test('genererId est unique et préfixé', () => {
    const a = genererId('n'), b = genererId('n')
    expect(a).not.toBe(b)
    expect(a.startsWith('n_')).toBe(true)
  })

  test('ajouterNoeud : entité avec valeurs par défaut', () => {
    const { schema, id } = ajouterNoeud(base(), { type: 'entite', texte: 'Produit' })
    const n = schema.noeuds.find((x) => x.id === id)!
    expect(n.affichage).toBe('cylindre')
    expect(n.champs).toEqual([])
    valide(schema)
  })

  test('modifierNoeud et deplacerNoeuds', () => {
    let s = modifierNoeud(base(), 'n2', { statut: 'validee' })
    s = deplacerNoeuds(s, { n1: { x: 5, y: 6 } })
    expect(s.noeuds[1].statut).toBe('validee')
    expect(s.noeuds[0].position).toEqual({ x: 5, y: 6 })
    valide(s)
  })

  test('supprimer un nœud supprime ses liens', () => {
    const s = supprimerElements(base(), ['n2'])
    expect(s.liens.map((l) => l.id)).toEqual(['r1'])
    valide(s)
  })

  test('supprimer un groupe libère ses enfants', () => {
    const s = supprimerElements(base(), ['g1'])
    expect(s.noeuds.find((n) => n.id === 'n2')!.parent).toBeUndefined()
    valide(s)
  })

  test('supprimer un lien seul', () => {
    const s = supprimerElements(base(), ['l1'])
    expect(s.liens.length).toBe(3)
    expect(s.noeuds.length).toBe(6)
  })

  test('connecter entité→étape crée un lien donnees en lecture', () => {
    const s = supprimerElements(base(), ['d1'])
    const r = connecter(s, 'e1', 'n2')
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.schema.liens.at(-1)).toMatchObject({ de: 'e1', vers: 'n2', nature: 'donnees', sens: 'lecture' })
    valide(r.valeur.schema)
  })

  test('connecter étape→entité crée un lien en écriture', () => {
    const r = connecter(base(), 'n2', 'e2', { cote_de: 'droite' })
    expect(r.ok && r.valeur.schema.liens.at(-1)).toMatchObject({ nature: 'donnees', sens: 'ecriture', cote_de: 'droite' })
  })

  test('connecter entité→entité crée une relation 1-N', () => {
    const r = connecter(base(), 'e2', 'e1')
    expect(r.ok && r.valeur.schema.liens.at(-1)).toMatchObject({ nature: 'relation', cardinalite: '1-N' })
  })

  test('connecter deux étapes crée un flux sans nature explicite', () => {
    const r = connecter(base(), 'n1', 'n3')
    expect(r.ok && r.valeur.schema.liens.at(-1)!.nature).toBeUndefined()
  })

  test('connecter vers un groupe, vers soi, ou une combinaison interdite est refusé', () => {
    expect(connecter(base(), 'n1', 'g1').ok).toBe(false)
    expect(connecter(base(), 'n1', 'n1').ok).toBe(false)
    expect(connecter(base(), 'e1', 'n1').ok).toBe(false) // entité → début
  })

  test('modifierLien', () => {
    const s = modifierLien(base(), 'l2', { texte: 'Oui' })
    expect(s.liens[1].texte).toBe('Oui')
  })

  test('ajouterChamp', () => {
    const s = ajouterChamp(base(), 'e2', { nom: 'date', type: 'date' })
    expect(s.noeuds[5].champs!.map((c) => c.nom)).toEqual(['numero', 'date'])
    valide(s)
  })

  test('renommerChamp met à jour les liens donnees', () => {
    const s = renommerChamp(base(), 'e1', 'email', 'courriel')
    expect(s.noeuds[4].champs!.map((c) => c.nom)).toEqual(['nom', 'courriel'])
    expect(s.liens[2].champs).toEqual(['nom', 'courriel'])
    valide(s)
  })

  test('renommerChamp vers un nom existant est sans effet', () => {
    const avant = base()
    expect(renommerChamp(avant, 'e1', 'email', 'nom')).toEqual(avant)
  })

  test('supprimerChamp retire le champ des liens donnees', () => {
    const s = supprimerChamp(base(), 'e1', 'nom')
    expect(s.liens[2].champs).toEqual(['email'])
    valide(s)
  })

  test('dupliquer copie les liens internes seulement', () => {
    const { schema, ids } = dupliquer(base(), ['n1', 'n2'])
    expect(ids.length).toBe(2)
    expect(schema.noeuds.length).toBe(8)
    expect(schema.liens.length).toBe(5) // l1 copié, l2 et d1 non
    const copie = schema.noeuds.find((n) => n.id === ids[1])!
    expect(copie.position).toEqual({ x: 50, y: 50 })
    valide(schema)
  })

  test('importerEntites copie relations internes et renomme les doublons', () => {
    const cible: Schema = { format: 'esquisse', version: 1, titre: 'C', noeuds: [{ id: 'x', type: 'entite', texte: 'Client', champs: [] }], liens: [] }
    const s = importerEntites(cible, base(), ['e1', 'e2'])
    expect(s.noeuds.map((n) => n.texte)).toEqual(['Client', 'Client (2)', 'Commande'])
    expect(s.liens.length).toBe(1)
    expect(s.liens[0].nature).toBe('relation')
    expect(s.noeuds[1].position).toBeUndefined()
    expect(s.noeuds[1].id).not.toBe('e1')
    valide(s)
  })

  test('assainir retire les champs disparus, les liens vidés et les parents orphelins', () => {
    const s = base()
    s.noeuds[1].parent = 'g_disparu'
    s.liens.push({ id: 'd2', de: 'e2', vers: 'n2', nature: 'donnees', sens: 'lecture', champs: ['montant'] })
    s.liens[2].champs = ['nom', 'adresse']
    const r = assainir(s)
    expect(r.noeuds[1].parent).toBeUndefined()
    expect(r.liens.find((l) => l.id === 'd1')!.champs).toEqual(['nom'])
    expect(r.liens.find((l) => l.id === 'd2')).toBeUndefined()
    valide(r)
    const propre = base()
    expect(assainir(propre)).toBe(propre)
  })

  test('libererCotes rend automatiques les points d’attache des liens des cases déplacées', () => {
    const s = base()
    s.liens[0].cote_de = 'bas'; s.liens[0].cote_vers = 'droite'
    s.liens[1].cote_de = 'haut'
    s.liens[3].cote_vers = 'gauche'
    const r = libererCotes(s, ['n1'])
    expect(r.liens[0].cote_de).toBeUndefined()
    expect(r.liens[0].cote_vers).toBeUndefined()
    expect(r.liens[1].cote_de).toBe('haut')
    expect(r.liens[3].cote_vers).toBe('gauche')
    expect(libererCotes(s, ['n3'])).not.toBe(s)
    expect(libererCotes(base(), ['n1']).liens).toEqual(base().liens)
  })

  test('la fonction ne modifie pas le schéma reçu', () => {
    const s = base()
    const copie = structuredClone(s)
    supprimerElements(s, ['n2', 'g1'])
    renommerChamp(s, 'e1', 'nom', 'x')
    dupliquer(s, ['n1'])
    deplacerNoeuds(s, { n1: { x: 1, y: 1 } })
    expect(s).toEqual(copie)
  })
})
