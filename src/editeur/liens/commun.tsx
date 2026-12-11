import { EdgeLabelRenderer, Position } from '@xyflow/react'
import type { ReactNode } from 'react'
import { tailleDe, type Noeud } from '../../format'

/**
 * Pointe de flèche dessinée comme un simple chemin (et non un « marker » SVG),
 * pour qu'elle apparaisse aussi dans l'export PNG.
 * La pointe touche (x, y) et entre dans la case située du côté `cote`.
 */
export function Pointe({ x, y, cote, className }: { x: number; y: number; cote: Position; className?: string }) {
  const L = 10, E = 5
  const p = {
    [Position.Left]: `M${x - L},${y - E} L${x},${y} L${x - L},${y + E} Z`,
    [Position.Right]: `M${x + L},${y - E} L${x},${y} L${x + L},${y + E} Z`,
    [Position.Top]: `M${x - E},${y - L} L${x},${y} L${x + E},${y - L} Z`,
    [Position.Bottom]: `M${x - E},${y + L} L${x},${y} L${x + E},${y + L} Z`,
  }[cote]
  return <path d={p} className={`esq-pointe ${className ?? ''}`} />
}

/**
 * Point d'attache décalé de `d` px le long du côté `cote` d'une case (voir `repartirAttaches`).
 * Sur un losange ou un cercle, le point glisse sur le contour pour rester collé à la forme.
 */
export function attache(x: number, y: number, cote: Position, d: number, n: Noeud): { x: number; y: number } {
  if (!d) return { x, y }
  const t = tailleDe(n)
  const vertical = cote === Position.Left || cote === Position.Right
  let retrait = 0
  if (n.type === 'decision') retrait = Math.abs(d) * (vertical ? t.l / t.h : t.h / t.l)
  else if (n.type === 'debut' || n.type === 'fin') {
    const r = Math.min(t.l, t.h) / 2
    retrait = r - Math.sqrt(Math.max(0, r * r - d * d))
  }
  const sens = cote === Position.Top || cote === Position.Left ? 1 : -1
  return vertical ? { x: x + sens * retrait, y: y + d } : { x: x + d, y: y + sens * retrait }
}

export type PlaceEtiquette = 'droite' | 'dessus'

/**
 * Où mettre le libellé d'une flèche à angles droits pour qu'il ne soit pas sur le trait :
 * à droite si le segment du milieu est vertical, au-dessus s'il est horizontal.
 */
export function placeEtiquette(p: { sourceX: number; sourceY: number; targetX: number; targetY: number; sourcePosition: Position }): PlaceEtiquette {
  const horizontal = p.sourcePosition === Position.Left || p.sourcePosition === Position.Right
  if (horizontal) return Math.abs(p.sourceY - p.targetY) > 4 ? 'droite' : 'dessus'
  return Math.abs(p.sourceX - p.targetX) > 4 ? 'dessus' : 'droite'
}

const DECALAGE: Record<PlaceEtiquette, string> = {
  droite: 'translate(8px, -50%)',
  dessus: 'translate(-50%, calc(-100% - 6px))',
}

export function Etiquette({ x, y, children, className, place = 'dessus' }: { x: number; y: number; children: ReactNode; className?: string; place?: PlaceEtiquette }) {
  return (
    <EdgeLabelRenderer>
      <div
        className={`esq-etiquette nodrag nopan ${className ?? ''}`}
        style={{ transform: `translate(${x}px, ${y}px) ${DECALAGE[place]}` }}
      >
        {children}
      </div>
    </EdgeLabelRenderer>
  )
}
