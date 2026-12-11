import { BaseEdge, getSmoothStepPath, type EdgeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import type { LienRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { Etiquette, placeEtiquette, Pointe } from './commun'

const LIBELLE: Record<string, string> = { '1-1': '1 to 1', '1-N': '1 to N', 'N-N': 'N to N' }

/** Relation entre deux entités : double flèche et cardinalité. */
export function LienRelation(p: EdgeProps<LienRF>) {
  const ed = useEditeur()
  const [chemin, lx, ly] = getSmoothStepPath({ ...p, borderRadius: 10, offset: 16 })
  const lien = p.data!.lien
  const enEdition = ed.editionId === p.id
  return (
    <g className={`esq-lien esq-lien-relation ${p.selected ? 'esq-choisi' : ''}`}>
      <BaseEdge path={chemin} interactionWidth={16} />
      <Pointe x={p.targetX} y={p.targetY} cote={p.targetPosition} />
      <Pointe x={p.sourceX} y={p.sourceY} cote={p.sourcePosition} />
      <Etiquette x={lx} y={ly} place={placeEtiquette(p)} className="esq-etiquette-forte">
        {enEdition ? (
          <TexteEditable
            valeur={lien.texte ?? ''}
            multiligne={false}
            enEdition
            onValider={(t) => ed.validerTexteLien(p.id, t)}
            onFin={() => ed.setEditionId(null)}
          />
        ) : (
          <>
            {LIBELLE[lien.cardinalite ?? ''] ?? lien.cardinalite}
            {lien.texte ? <span className="esq-etiquette-sous">{lien.texte}</span> : null}
          </>
        )}
      </Etiquette>
    </g>
  )
}
