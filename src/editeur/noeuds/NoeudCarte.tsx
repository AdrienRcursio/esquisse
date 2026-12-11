import type { NodeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import type { NoeudRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { classesNoeud, Pastille } from './NoeudForme'
import { Poignees } from './Poignees'

/** Idée centrale d'une carte mentale : case arrondie. */
export function NoeudIdee({ id, data, selected, width, height }: NodeProps<NoeudRF>) {
  const n = data.noeud
  const ed = useEditeur()
  return (
    <div className={classesNoeud(n, data.couleur ?? 'bleu', selected)} style={{ width, height }}>
      <TexteEditable
        className="esq-texte"
        valeur={n.texte}
        enEdition={ed.editionId === id}
        onValider={(t) => ed.validerTexteNoeud(id, t)}
        onFin={() => ed.setEditionId(null)}
        onTab={() => ed.creerBranche(id, 'enfant')}
      />
      <Pastille statut={n.statut} />
      <Poignees />
    </div>
  )
}

/** Branche de carte mentale : simple texte, sans cadre. */
/** Police des branches : sert à mesurer leur texte (doit correspondre à .esq-texte-branche dans theme.css). */
export const POLICE_BRANCHE = "500 14px system-ui, 'Segoe UI', sans-serif"

let contexteMesure: CanvasRenderingContext2D | null = null
export function mesurerBranche(texte: string): number {
  contexteMesure ??= document.createElement('canvas').getContext('2d')
  if (!contexteMesure) return texte.length * 7.5
  contexteMesure.font = POLICE_BRANCHE
  return contexteMesure.measureText(texte).width
}

export function NoeudBranche({ id, data, selected, width }: NodeProps<NoeudRF>) {
  const n = data.noeud
  const ed = useEditeur()
  return (
    <div className={classesNoeud(n, data.couleur ?? 'gris', selected)} style={{ width }}>
      <TexteEditable
        className="esq-texte-branche"
        valeur={n.texte}
        multiligne={false}
        placeholder="…"
        enEdition={ed.editionId === id}
        onValider={(t) => ed.validerTexteNoeud(id, t)}
        onFin={() => ed.setEditionId(null)}
        onTab={() => ed.creerBranche(id, 'enfant')}
      />
      <Pastille statut={n.statut} />
      <Poignees />
    </div>
  )
}
