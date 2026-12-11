import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react'
import type { LienRF } from '../conversion'

/** Trait courbe d'une carte mentale, sans pointe, de la couleur de la carte. */
export function LienBranche(p: EdgeProps<LienRF>) {
  const [chemin] = getBezierPath({ ...p, curvature: 0.5 })
  return (
    <g className={`esq-lien esq-lien-branche couleur-${p.data?.couleur ?? 'gris'} ${p.selected ? 'esq-choisi' : ''}`}>
      <BaseEdge path={chemin} interactionWidth={16} />
    </g>
  )
}
