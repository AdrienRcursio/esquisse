import { describe, expect, test } from 'vitest'
import { placerManquants, placerTout, tailleDe, type Noeud, type Schema } from '../../src/format'

function chevauche(a: Noeud, b: Noeud): boolean {
  const ta = tailleDe(a), tb = tailleDe(b)
  return a.position!.x < b.position!.x + tb.l && b.position!.x < a.position!.x + ta.l &&
    a.position!.y < b.position!.y + tb.h && b.position!.y < a.position!.y + ta.h
}

function exemple(): Schema {
  return {
    format: 'esquisse', version: 1, titre: 'T',
    noeuds: [
      { id: 'a', type: 'debut', texte: 'A' },
      { id: 'b', type: 'etape', texte: 'B', parent: 'g' },
      { id: 'c', type: 'decision', texte: 'C', parent: 'g' },
      { id: 'd', type: 'fin', texte: 'D' },
      { id: 'e', type: 'etape', texte: 'E' },
      { id: 'n', type: 'note', texte: 'Note' },
      { id: 'g', type: 'groupe', texte: 'G' },
      { id: 'x', type: 'entite', texte: 'X', champs: [] },
    ],
    liens: [
      { id: 'l1', de: 'a', vers: 'b' },
      { id: 'l2', de: 'b', vers: 'c' },
      { id: 'l3', de: 'c', vers: 'd', texte: 'Oui' },
      { id: 'l4', de: 'c', vers: 'e', texte: 'Non' },
      { id: 'l5', de: 'x', vers: 'b', nature: 'donnees', sens: 'lecture' },
    ],
  }
}

const par = (s: Schema, id: string) => s.noeuds.find((n) => n.id === id)!

describe('mise en page', () => {
  test('placerTout : tous les nœuds ont une position', () => {
    const s = placerTout(exemple())
    expect(s.noeuds.every((n) => n.position && Number.isFinite(n.position.x))).toBe(true)
  })

  test('placerTout : aucun chevauchement entre nœuds hors groupes', () => {
    const ns = placerTout(exemple()).noeuds.filter((n) => n.type !== 'groupe')
    for (let i = 0; i < ns.length; i++)
      for (let j = i + 1; j < ns.length; j++) expect(chevauche(ns[i], ns[j]), `${ns[i].id}/${ns[j].id}`).toBe(false)
  })

  test('placerTout : flux de gauche à droite', () => {
    const s = placerTout(exemple())
    expect(par(s, 'a').position!.x).toBeLessThan(par(s, 'b').position!.x)
    expect(par(s, 'b').position!.x).toBeLessThan(par(s, 'c').position!.x)
  })

  test('placerTout termine avec une boucle A→B→A', () => {
    const s = exemple()
    s.liens.push({ id: 'l9', de: 'e', vers: 'a' })
    const r = placerTout(s)
    expect(r.noeuds.every((n) => n.position)).toBe(true)
  })

  test('une entité liée à une tâche est placée au-dessus d’elle, centrée', () => {
    const s: Schema = {
      format: 'esquisse', version: 1, titre: '',
      noeuds: [
        { id: 'd', type: 'debut', texte: 'Début' },
        { id: 'e1', type: 'etape', texte: 'Étape 1' },
        { id: 'e2', type: 'etape', texte: 'Étape 2' },
        { id: 'x', type: 'entite', texte: 'Gexcell', champs: [] },
      ],
      liens: [
        { id: 'l1', de: 'd', vers: 'e1' },
        { id: 'l2', de: 'e1', vers: 'e2' },
        { id: 'l3', de: 'x', vers: 'e1', nature: 'donnees', sens: 'lecture' },
      ],
    }
    const r = placerTout(s)
    const x = par(r, 'x'), e1 = par(r, 'e1'), d = par(r, 'd')
    expect(x.position!.y + tailleDe(x).h).toBeLessThanOrEqual(e1.position!.y - 40)
    expect(Math.abs(x.position!.x + tailleDe(x).l / 2 - (e1.position!.x + tailleDe(e1).l / 2))).toBeLessThanOrEqual(1)
    // Le début reste dans le flux, à gauche de l'étape (et non poussé par l'entité).
    expect(d.position!.x + tailleDe(d).l).toBeLessThan(e1.position!.x)
    expect(Math.abs(d.position!.y + tailleDe(d).h / 2 - (e1.position!.y + tailleDe(e1).h / 2))).toBeLessThanOrEqual(1)
  })

  test('deux entités au-dessus de la même tâche ne se chevauchent pas', () => {
    const s: Schema = {
      format: 'esquisse', version: 1, titre: '',
      noeuds: [
        { id: 'e1', type: 'etape', texte: 'Étape 1' },
        { id: 'x', type: 'entite', texte: 'X', champs: [] },
        { id: 'y', type: 'entite', texte: 'Y', champs: [] },
      ],
      liens: [
        { id: 'a', de: 'x', vers: 'e1', nature: 'donnees', sens: 'lecture' },
        { id: 'b', de: 'e1', vers: 'y', nature: 'donnees', sens: 'ecriture' },
      ],
    }
    const r = placerTout(s)
    expect(chevauche(par(r, 'x'), par(r, 'y'))).toBe(false)
  })

  test('les notes sont sous le schéma', () => {
    const s = placerTout(exemple())
    const autres = s.noeuds.filter((n) => n.type !== 'note' && n.type !== 'groupe')
    const bas = Math.max(...autres.map((n) => n.position!.y + tailleDe(n).h))
    expect(par(s, 'n').position!.y).toBeGreaterThanOrEqual(bas + 80)
  })

  test('le groupe englobe ses enfants', () => {
    const s = placerTout(exemple())
    const g = par(s, 'g')
    for (const id of ['b', 'c']) {
      const n = par(s, id), t = tailleDe(n)
      expect(n.position!.x).toBeGreaterThanOrEqual(g.position!.x + 24)
      expect(n.position!.y).toBeGreaterThanOrEqual(g.position!.y + 32)
      expect(n.position!.x + t.l).toBeLessThanOrEqual(g.position!.x + g.taille!.l - 24)
      expect(n.position!.y + t.h).toBeLessThanOrEqual(g.position!.y + g.taille!.h - 24)
    }
  })

  test('groupe vide : 240×160', () => {
    const s: Schema = { format: 'esquisse', version: 1, titre: '', noeuds: [{ id: 'g', type: 'groupe', texte: '' }], liens: [] }
    expect(par(placerTout(s), 'g').taille).toEqual({ l: 240, h: 160 })
  })

  test('tailleDe : entité en détail', () => {
    const n: Noeud = { id: 'x', type: 'entite', texte: '', affichage: 'detail', champs: [{ nom: 'a' }, { nom: 'b' }, { nom: 'c' }, { nom: 'd' }] }
    expect(tailleDe(n)).toEqual({ l: 320, h: 128 })
    expect(tailleDe({ ...n, taille: { l: 10, h: 20 } })).toEqual({ l: 10, h: 20 })
  })

  test('placerManquants ne bouge pas les nœuds déjà placés', () => {
    const s = placerTout(exemple())
    s.noeuds.push({ id: 'f', type: 'etape', texte: 'F' })
    s.liens.push({ id: 'l8', de: 'd', vers: 'f' })
    const r = placerManquants(s)
    for (const n of s.noeuds) if (n.position && n.type !== 'groupe') expect(par(r, n.id).position).toEqual(n.position)
  })

  test('placerManquants place un nouveau nœud à droite de son prédécesseur', () => {
    const s = placerTout(exemple())
    s.noeuds.push({ id: 'f', type: 'etape', texte: 'F' })
    s.liens.push({ id: 'l8', de: 'd', vers: 'f' })
    const r = placerManquants(s)
    const d = par(r, 'd'), f = par(r, 'f')
    expect(f.position!.x).toBe(d.position!.x + tailleDe(d).l + 80)
    for (const n of r.noeuds) if (n.id !== 'f' && n.type !== 'groupe') expect(chevauche(n, f)).toBe(false)
  })

  test('placerManquants sans prédécesseur : sous le schéma', () => {
    const s = placerTout(exemple())
    s.noeuds.push({ id: 'f', type: 'etape', texte: 'F' })
    const bas = Math.max(...s.noeuds.filter((n) => n.position).map((n) => n.position!.y + tailleDe(n).h))
    expect(par(placerManquants(s), 'f').position!.y).toBeGreaterThanOrEqual(bas + 80)
  })

  test('placerManquants sur un schéma sans aucune position équivaut à placerTout', () => {
    expect(placerManquants(exemple())).toEqual(placerTout(exemple()))
  })
})
