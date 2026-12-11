import { describe, expect, test } from 'vitest'
import { en } from '../../src/i18n/en'
import { fr } from '../../src/i18n/fr'
import { creerMagasinLangue, estSingulier, langueDepart, traduire, type Cle } from '../../src/i18n'

function zoneMemoire() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } }
}

describe('dictionnaires', () => {
  test('mêmes clés, aucun texte vide, mêmes variables', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(fr).sort())
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
    for (const c of Object.keys(fr) as Cle[]) {
      expect(fr[c].trim(), c).not.toBe('')
      expect(en[c].trim(), c).not.toBe('')
      expect(vars(en[c]), c).toEqual(vars(fr[c]))
    }
  })
})

describe('traduire', () => {
  test('remplace les variables', () => {
    expect(traduire('fr', 'message.enregistre', { nom: 'a.json' })).toBe('Enregistré dans a.json')
    expect(traduire('en', 'message.enregistre', { nom: 'a.json' })).toBe('Saved to a.json')
  })
  test('une variable saisie par l’utilisateur reste littérale', () => {
    expect(traduire('fr', 'message.enregistre', { nom: '$& {nom}' })).toBe('Enregistré dans $& {nom}')
  })
})

describe('langue de départ', () => {
  test('choix enregistré, sinon navigateur', () => {
    expect(langueDepart('en', 'fr-FR')).toBe('en')
    expect(langueDepart(null, 'fr-CA')).toBe('fr')
    expect(langueDepart(null, 'de-DE')).toBe('en')
    expect(langueDepart('klingon', 'fr')).toBe('fr')
    expect(langueDepart(null, undefined)).toBe('en')
  })
})

describe('magasin de langue', () => {
  test('stockage bloqué : démarre et change quand même', () => {
    const bloque = { getItem(): string | null { throw new Error() }, setItem() { throw new Error() } }
    const m = creerMagasinLangue(bloque, 'fr')
    expect(m.lire()).toBe('fr')
    m.changer('en')
    expect(m.lire()).toBe('en')
  })
  test('sans stockage', () => {
    expect(creerMagasinLangue(null, 'en-US').lire()).toBe('en')
  })
  test('prévient les abonnés et retient le choix', () => {
    const zone = zoneMemoire()
    const m = creerMagasinLangue(zone, 'fr')
    let appels = 0
    const fin = m.abonner(() => appels++)
    m.changer('en')
    expect(appels).toBe(1)
    expect(zone.getItem('esquisse:langue')).toBe('en')
    expect(creerMagasinLangue(zone, 'fr').lire()).toBe('en')
    fin()
    m.changer('fr')
    expect(appels).toBe(1)
  })
})

describe('singulier ou pluriel', () => {
  test('français : 0 et 1 au singulier ; anglais : 1 seulement', () => {
    expect([0, 1, 2].map((n) => estSingulier('fr', n))).toEqual([true, true, false])
    expect([0, 1, 2].map((n) => estSingulier('en', n))).toEqual([false, true, false])
  })
  test('nombre de champs', () => {
    expect(traduire('en', 'app.unChamp', { n: 1 })).toBe('1 field')
    expect(traduire('fr', 'app.unChamp', { n: 0 })).toBe('0 champ')
  })
})
