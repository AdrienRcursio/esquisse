import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import type { NoeudRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { classesNoeud } from './NoeudForme'

/** Cadre qui regroupe des cases (pas de points de connexion : aucune flèche ne part d'un groupe). */
export function NoeudGroupe({ id, data, selected, width, height }: NodeProps<NoeudRF>) {
  const n = data.noeud
  const ed = useEditeur()
  return (
    <div className={classesNoeud(n, 'gris', selected)} style={{ width, height }}>
      <NodeResizer isVisible={selected} minWidth={120} minHeight={80} onResizeEnd={(_, p) => ed.redimensionner(id, p)} />
      <TexteEditable
        className="esq-titre-groupe"
        valeur={n.texte}
        multiligne={false}
        enEdition={ed.editionId === id}
        onValider={(t) => ed.validerTexteNoeud(id, t)}
        onFin={() => ed.setEditionId(null)}
      />
    </div>
  )
}
