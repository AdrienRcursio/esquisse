import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import type { NoeudRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { classesNoeud, Pastille } from './NoeudForme'
import { Poignees } from './Poignees'

export function NoeudNote({ id, data, selected, width, height }: NodeProps<NoeudRF>) {
  const n = data.noeud
  const ed = useEditeur()
  return (
    <div className={classesNoeud(n, 'jaune', selected)} style={{ width, height }}>
      <NodeResizer isVisible={selected} minWidth={100} minHeight={60} onResizeEnd={(_, p) => ed.redimensionner(id, p)} />
      <TexteEditable
        className="esq-texte esq-texte-note"
        valeur={n.texte}
        enEdition={ed.editionId === id}
        onValider={(t) => ed.validerTexteNoeud(id, t)}
        onFin={() => ed.setEditionId(null)}
      />
      <Pastille statut={n.statut} />
      <Poignees />
    </div>
  )
}
