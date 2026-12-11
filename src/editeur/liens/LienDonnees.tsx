import { BaseEdge, getBezierPath, type EdgeProps } from '@xyflow/react'
import type { LienRF } from '../conversion'
import { useT } from '../../i18n/react'
import { Etiquette, placeEtiquette, Pointe } from './commun'

/** Lien de données (pointillé) : la tâche lit ou écrit certains champs d'une entité. */
export function LienDonnees(p: EdgeProps<LienRF>) {
  const [chemin, lx, ly] = getBezierPath(p)
  const t = useT()
  const lien = p.data!.lien
  const verbe = t(lien.sens === 'ecriture' ? 'lien.ecrit' : 'lien.lit')
  const champs = lien.champs && lien.champs.length ? lien.champs.join(', ') : t('lien.tout')
  return (
    <g className={`esq-lien esq-lien-donnees ${p.selected ? 'esq-choisi' : ''}`}>
      <BaseEdge path={chemin} interactionWidth={16} />
      <Pointe x={p.targetX} y={p.targetY} cote={p.targetPosition} />
      <Etiquette x={lx} y={ly} place={placeEtiquette(p)} className="esq-etiquette-donnees">
        <span className="esq-sens">{verbe}</span> {champs}
      </Etiquette>
    </g>
  )
}
