import { tr } from '../i18n/react'
import { getViewportForBounds } from '@xyflow/react'
import { toPng } from 'html-to-image'
import { tailleDe, type Schema } from '../format'

const MARGE = 40

/** Exporte tout le schéma en PNG, sur le fond du thème affiché. */
export async function exporterPNG(conteneur: HTMLElement, s: Schema, nomFichier: string): Promise<void> {
  const vue = conteneur.querySelector<HTMLElement>('.react-flow__viewport')
  if (!vue || !s.noeuds.length) throw new Error(tr('app.rienAExporter'))
  const places = s.noeuds.filter((n) => n.position)
  const x1 = Math.min(...places.map((n) => n.position!.x))
  const y1 = Math.min(...places.map((n) => n.position!.y))
  const x2 = Math.max(...places.map((n) => n.position!.x + tailleDe(n).l))
  const y2 = Math.max(...places.map((n) => n.position!.y + tailleDe(n).h))
  const echelle = Math.min(2, 4000 / Math.max(x2 - x1 + 2 * MARGE, y2 - y1 + 2 * MARGE))
  const largeur = Math.round((x2 - x1 + 2 * MARGE) * echelle)
  const hauteur = Math.round((y2 - y1 + 2 * MARGE) * echelle)
  const v = getViewportForBounds({ x: x1, y: y1, width: x2 - x1, height: y2 - y1 }, largeur, hauteur, 0.1, 4, MARGE * echelle)
  const fond = getComputedStyle(document.documentElement).getPropertyValue('--fond-canevas').trim() || '#ffffff'
  // Les couleurs SVG viennent de variables CSS que la capture ne résout pas : on les fige le temps de l'export.
  const svg = [...vue.querySelectorAll<SVGElement>('path, polygon, ellipse, circle, rect, line')]
  const anciens = svg.map((el) => el.getAttribute('style'))
  for (const el of svg) {
    const c = getComputedStyle(el)
    el.style.fill = c.fill
    el.style.stroke = c.stroke
    el.style.strokeWidth = c.strokeWidth
    el.style.strokeDasharray = c.strokeDasharray
  }
  const restaurer = () => svg.forEach((el, i) => (anciens[i] === null ? el.removeAttribute('style') : el.setAttribute('style', anciens[i]!)))
  let url: string
  try {
    url = await capturer()
  } finally {
    restaurer()
  }
  const a = document.createElement('a')
  a.href = url
  a.download = nomFichier
  a.click()

  function capturer() {
    return toPng(vue!, {
    backgroundColor: fond,
    width: largeur,
    height: hauteur,
    style: { width: `${largeur}px`, height: `${hauteur}px`, transform: `translate(${v.x}px, ${v.y}px) scale(${v.zoom})` },
    filter: (el) => !(el instanceof HTMLElement && (el.classList.contains('react-flow__handle') || el.classList.contains('react-flow__resize-control'))),
    })
  }
}
