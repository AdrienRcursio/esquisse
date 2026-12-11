import { Handle, Position } from '@xyflow/react'
import type { CSSProperties } from 'react'

const COTES = [
  { id: 'haut', position: Position.Top },
  { id: 'bas', position: Position.Bottom },
  { id: 'gauche', position: Position.Left },
  { id: 'droite', position: Position.Right },
] as const

/** Les 4 points de connexion d'une case (mode de connexion « libre » : chacun sert de départ ou d'arrivée). */
export function Poignees({ styles }: { styles?: Partial<Record<'haut' | 'bas' | 'gauche' | 'droite', CSSProperties>> }) {
  return (
    <>
      {COTES.map((c) => (
        <Handle key={c.id} id={c.id} type="source" position={c.position} className="esq-poignee" style={styles?.[c.id]} />
      ))}
    </>
  )
}
