import { expect, test } from 'vitest'
import { actionPourTouche } from '../../src/editeur/raccourcis'

const t = (key: string, o: Partial<{ ctrlKey: boolean; shiftKey: boolean; dansSaisie: boolean }> = {}) =>
  actionPourTouche({ key, ctrlKey: false, shiftKey: false, dansSaisie: false, ...o })

test('outils', () => {
  expect(t('e')).toBe('outil-etape')
  expect(t('E')).toBe('outil-etape')
  expect(t('d')).toBe('outil-decision')
  expect(t('o')).toBe('outil-debut')
  expect(t('n')).toBe('outil-note')
  expect(t('g')).toBe('outil-groupe')
  expect(t('b')).toBe('outil-entite')
})

test('commandes', () => {
  expect(t('z', { ctrlKey: true })).toBe('annuler')
  expect(t('y', { ctrlKey: true })).toBe('retablir')
  expect(t('Z', { ctrlKey: true, shiftKey: true })).toBe('retablir')
  expect(t('c', { ctrlKey: true })).toBe('copier')
  expect(t('v', { ctrlKey: true })).toBe('coller')
  expect(t('d', { ctrlKey: true })).toBe('dupliquer')
  expect(t('Delete')).toBe('supprimer')
  expect(t('Backspace')).toBe('supprimer')
  expect(t('Escape')).toBe('echap')
})

test('cartes mentales', () => {
  expect(t('m')).toBe('outil-idee')
  expect(t('Tab')).toBe('branche-enfant')
  expect(t('Enter')).toBe('branche-soeur')
  expect(t('Tab', { dansSaisie: true })).toBeNull()
  expect(t('Enter', { dansSaisie: true })).toBeNull()
})

test('dans une saisie : rien', () => {
  expect(t('e', { dansSaisie: true })).toBeNull()
  expect(t('z', { ctrlKey: true, dansSaisie: true })).toBeNull()
  expect(t('Delete', { dansSaisie: true })).toBeNull()
})

test('touche inconnue', () => {
  expect(t('x')).toBeNull()
  expect(t('e', { ctrlKey: true })).toBeNull()
})
