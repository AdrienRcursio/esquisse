import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import type { LienRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { attache, Etiquette, placeEtiquette, Pointe } from './commun'

export function LienFlux(p: EdgeProps<LienRF>) {
  const ed = useEditeur()
  const dec = p.data!.decalage
  const s = attache(p.sourceX, p.sourceY, p.sourcePosition, dec?.de ?? 0, p.data!.de)
  const c = attache(p.targetX, p.targetY, p.targetPosition, dec?.vers ?? 0, p.data!.vers)
  const q = { ...p, sourceX: s.x, sourceY: s.y, targetX: c.x, targetY: c.y }
  const [chemin, lx, ly] = getSmoothStepPath({ ...q, borderRadius: 10, offset: 16 })
  const lien = p.data!.lien
  const enEdition = ed.editionId === p.id
  return (
    <g className={`esq-lien esq-lien-flux ${p.selected ? 'esq-choisi' : ''}`}>
      <BaseEdge path={chemin} interactionWidth={16} />
      <Pointe x={c.x} y={c.y} cote={p.targetPosition} />
      {(lien.texte || enEdition) && (
        <Etiquette x={lx} y={ly} place={placeEtiquette(q)}>
          <TexteEditable
            valeur={lien.texte ?? ''}
            multiligne
            enEdition={enEdition}
            onValider={(t) => ed.validerTexteLien(p.id, t)}
            onFin={() => ed.setEditionId(null)}
          />
        </Etiquette>
      )}
    </g>
  )
}
