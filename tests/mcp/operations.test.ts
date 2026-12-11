import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { creerSchema, langueConnecteur, listerSchemas, lireSchema, modifierSchema } from '../../src/mcp/operations'
import { nomFichierSchema } from '../../src/format'

let dossier: string
beforeEach(() => { dossier = mkdtempSync(join(tmpdir(), 'esquisse-')) })
afterEach(() => { rmSync(dossier, { recursive: true, force: true }) })

const schemaAgent = {
  format: 'esquisse', version: 1, titre: 'Relance : impayés',
  noeuds: [
    { id: 'd', type: 'debut', texte: 'Début' },
    { id: 'e', type: 'etape', texte: 'Lister les factures' },
  ],
  liens: [{ id: 'l', de: 'd', vers: 'e' }],
}

describe('opérations du connecteur', () => {
  test('nomFichierSchema retire les caractères interdits', () => {
    expect(nomFichierSchema('Relance : impayés')).toBe('Relance - impayés.esquisse.json')
    expect(nomFichierSchema('  ')).toBe('schema.esquisse.json')
  })

  test('creer_schema : valide, place les cases, écrit un fichier', () => {
    const r = creerSchema(dossier, JSON.stringify(schemaAgent))
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur).toBe('Relance - impayés.esquisse.json')
    const ecrit = JSON.parse(readFileSync(join(dossier, r.valeur), 'utf8'))
    expect(ecrit.noeuds.every((n: any) => n.position)).toBe(true)
  })

  test('creer_schema : nom unique si le fichier existe', () => {
    creerSchema(dossier, JSON.stringify(schemaAgent))
    const r = creerSchema(dossier, JSON.stringify(schemaAgent))
    expect(r.ok && r.valeur).toBe('Relance - impayés (2).esquisse.json')
  })

  test('creer_schema : schéma invalide refusé, rien écrit', () => {
    const r = creerSchema(dossier, JSON.stringify({ ...schemaAgent, liens: [{ id: 'l', de: 'd', vers: 'zz' }] }))
    expect(r.ok).toBe(false)
    expect(listerSchemas(dossier)).toEqual([])
  })

  test('lister_schemas : fichiers .esquisse.json seulement, avec titre et nombre de cases', () => {
    creerSchema(dossier, JSON.stringify(schemaAgent))
    writeFileSync(join(dossier, 'autre.txt'), 'x')
    writeFileSync(join(dossier, 'casse.esquisse.json'), '{pas du json')
    const l = listerSchemas(dossier)
    expect(l.map((e) => e.fichier)).toEqual(['casse.esquisse.json', 'Relance - impayés.esquisse.json'])
    expect(l[1]).toMatchObject({ titre: 'Relance : impayés', cases: 2 })
    expect(l[0].erreur).toBeTruthy()
  })

  test('lire_schema : texte pour Claude ou JSON', () => {
    const c = creerSchema(dossier, JSON.stringify(schemaAgent))
    if (!c.ok) throw new Error()
    const t = lireSchema(dossier, c.valeur, 'texte')
    expect(t.ok && t.valeur).toContain('1. **Début**')
    const j = lireSchema(dossier, c.valeur, 'json')
    expect(j.ok && JSON.parse(j.valeur).titre).toBe('Relance : impayés')
    expect(lireSchema(dossier, 'absent.esquisse.json', 'json').ok).toBe(false)
  })

  test('modifier_schema : garde les positions existantes, place les nouvelles cases', () => {
    const c = creerSchema(dossier, JSON.stringify(schemaAgent))
    if (!c.ok) throw new Error()
    const avant = JSON.parse(readFileSync(join(dossier, c.valeur), 'utf8'))
    const posE = avant.noeuds[1].position
    const nouveau = {
      ...schemaAgent,
      noeuds: [...schemaAgent.noeuds, { id: 'f', type: 'fin', texte: 'Fin' }],
      liens: [...schemaAgent.liens, { id: 'l2', de: 'e', vers: 'f' }],
    }
    const r = modifierSchema(dossier, c.valeur, JSON.stringify(nouveau))
    expect(r.ok).toBe(true)
    const apres = JSON.parse(readFileSync(join(dossier, c.valeur), 'utf8'))
    expect(apres.noeuds[1].position).toEqual(posE)
    expect(apres.noeuds[2].position).toBeTruthy()
  })

  test('modifier_schema : fichier absent ou chemin hors du dossier refusé', () => {
    expect(modifierSchema(dossier, 'absent.esquisse.json', JSON.stringify(schemaAgent)).ok).toBe(false)
    expect(lireSchema(dossier, '..\\..\\secret.esquisse.json', 'json').ok).toBe(false)
    expect(lireSchema(dossier, 'pas-un-schema.txt', 'json').ok).toBe(false)
  })
})

describe('langue du connecteur', () => {
  test('ESQUISSE_LANG : fr (casse et espaces ignorés) seulement si demandé, anglais sinon', () => {
    for (const v of ['fr', 'FR', ' fr ', 'Fr']) expect(langueConnecteur(v)).toBe('fr')
    for (const v of [undefined, '', 'xx', 'fr-FR', 'en']) expect(langueConnecteur(v)).toBe('en')
  })

  test('texte pour Claude dans la langue choisie', () => {
    const c = creerSchema(dossier, JSON.stringify(schemaAgent))
    if (!c.ok) throw new Error()
    const en = lireSchema(dossier, c.valeur, 'texte', 'en')
    const fr = lireSchema(dossier, c.valeur, 'texte', 'fr')
    expect(en.ok && en.valeur).toContain('## Steps')
    expect(fr.ok && fr.valeur).toContain('## Étapes')
  })

  test('erreurs en anglais', () => {
    const r = lireSchema(dossier, 'x.esquisse.json', 'texte', 'fr')
    expect(!r.ok && r.erreurs[0]).toBe('File not found: "x.esquisse.json".')
    const m = modifierSchema(dossier, 'x.esquisse.json', JSON.stringify(schemaAgent))
    expect(!m.ok && m.erreurs[0]).toBe('File not found: "x.esquisse.json". Use creer_schema for a new diagram.')
    const k = creerSchema(dossier, JSON.stringify({ ...schemaAgent, version: 2 }))
    expect(!k.ok && k.erreurs[0]).toBe('The "version" field must be 1.')
    const n = lireSchema(dossier, '../a.esquisse.json', 'json', 'fr')
    expect(!n.ok && n.erreurs[0]).toMatch(/^File name rejected/)
  })
})
