import { expect, test } from 'vitest'
import { creerHistorique } from '../../src/format'

test('annuler puis retablir', () => {
  const h = creerHistorique(0)
  h.pousser(1); h.pousser(2)
  expect(h.annuler()).toBe(1)
  expect(h.annuler()).toBe(0)
  expect(h.annuler()).toBeNull()
  expect(h.peutAnnuler()).toBe(false)
  expect(h.retablir()).toBe(1)
  expect(h.present()).toBe(1)
})

test('pousser vide le rétablissement', () => {
  const h = creerHistorique('a')
  h.pousser('b'); h.annuler(); h.pousser('c')
  expect(h.peutRetablir()).toBe(false)
  expect(h.retablir()).toBeNull()
})

test('remplacer ne crée pas d’étape', () => {
  const h = creerHistorique(0)
  h.pousser(1)
  h.remplacer(2)
  expect(h.present()).toBe(2)
  expect(h.annuler()).toBe(0)
  expect(h.annuler()).toBeNull()
})

test('limite respectée', () => {
  const h = creerHistorique(0, 3)
  for (let i = 1; i <= 10; i++) h.pousser(i)
  let n = 0
  while (h.annuler() !== null) n++
  expect(n).toBe(3)
})
