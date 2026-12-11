import { expect, test } from 'vitest'
import { tr } from '../../src/i18n/react'
import { creerStockage } from '../../src/app/stockage'
import { nouveauSchema } from '../../src/format'

function zoneMemoire(limite = Infinity) {
  const m = new Map<string, string>()
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const total = [...m.entries()].filter(([c]) => c !== k).reduce((t, [, x]) => t + x.length, 0) + v.length
      if (total > limite) throw new DOMException('quota', 'QuotaExceededError')
      m.set(k, v)
    },
    removeItem: (k: string) => { m.delete(k) },
  }
}

test('ecrire puis lire', () => {
  const st = creerStockage(zoneMemoire())
  const s = nouveauSchema('A')
  expect(st.ecrire('x1', s).ok).toBe(true)
  expect(st.lire('x1')).toEqual(s)
  expect(st.lire('inconnu')).toBeNull()
})

test('lister trie par maj décroissante', async () => {
  const st = creerStockage(zoneMemoire())
  st.ecrire('a', nouveauSchema('A'))
  await new Promise((r) => setTimeout(r, 5))
  st.ecrire('b', nouveauSchema('B'), 'b.esquisse.json')
  expect(st.lister().map((e) => e.id)).toEqual(['b', 'a'])
  expect(st.lister()[0]).toMatchObject({ titre: 'B', fichier: 'b.esquisse.json' })
})

test('quota plein : ok false sans exception', () => {
  const st = creerStockage(zoneMemoire(50))
  const s = nouveauSchema('Un titre assez long pour dépasser la limite')
  const r = st.ecrire('a', s)
  expect(r.ok).toBe(false)
  // Le message suit la langue de l'environnement (navigateur, ou Node pendant les tests).
  if (!r.ok) expect(r.erreurs[0]).toBe(tr('app.stockagePlein'))
})

test('stockage inaccessible : lecture vide sans exception', () => {
  const st = creerStockage({ getItem: () => { throw new Error('bloqué') }, setItem: () => { throw new Error('bloqué') }, removeItem: () => {} })
  expect(st.lister()).toEqual([])
  expect(st.lire('a')).toBeNull()
  expect(st.ecrire('a', nouveauSchema('A')).ok).toBe(false)
})

test('supprimer', () => {
  const st = creerStockage(zoneMemoire())
  st.ecrire('a', nouveauSchema('A'))
  st.supprimer('a')
  expect(st.lister()).toEqual([])
  expect(st.lire('a')).toBeNull()
})

test('trouverParFichier', () => {
  const st = creerStockage(zoneMemoire())
  st.ecrire('a', nouveauSchema('A'), 'proc.esquisse.json')
  expect(st.trouverParFichier('proc.esquisse.json')).toBe('a')
  expect(st.trouverParFichier('autre.json')).toBeNull()
})

test('le fichier lié est conservé quand on réécrit sans le préciser', () => {
  const st = creerStockage(zoneMemoire())
  st.ecrire('a', nouveauSchema('A'), 'proc.esquisse.json')
  st.ecrire('a', nouveauSchema('A2'))
  expect(st.lister()[0]).toMatchObject({ titre: 'A2', fichier: 'proc.esquisse.json' })
})
