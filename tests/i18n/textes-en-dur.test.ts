// Garde-fou : aucun texte français écrit en dur dans l'interface (tout passe par src/i18n).
// Ne voit que les lignes avec une lettre accentuée : les textes sans accent sont vérifiés à la relecture.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const DOSSIERS = ['src/app', 'src/editeur']

function fichiers(d: string): string[] {
  return readdirSync(d).flatMap((f) => {
    const p = join(d, f)
    return statSync(p).isDirectory() ? fichiers(p) : /\.tsx?$/.test(f) ? [p] : []
  })
}

const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, '')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1')

test('aucun texte français en dur dans src/app et src/editeur', () => {
  const fautes: string[] = []
  for (const f of DOSSIERS.flatMap(fichiers)) {
    sansCommentaires(readFileSync(f, 'utf8')).split('\n').forEach((ligne, i) => {
      if (/console\.error|throw new Error\('useEditeur/.test(ligne)) return
      if (/[À-ÿ]/.test(ligne)) fautes.push(`${f}:${i + 1}: ${ligne.trim().slice(0, 90)}`)
    })
  }
  expect(fautes).toEqual([])
})
