import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { importerSchema } from '../../src/format'

test("l'exemple publié est un schéma valide", () => {
  const r = importerSchema(readFileSync('examples/invoice-reminder.esquisse.json', 'utf8'), 'en')
  expect(r.ok ? [] : r.erreurs).toEqual([])
})
