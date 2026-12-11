import { NodeResizer, type NodeProps } from '@xyflow/react'
import { useEditeur } from '../contexte'
import { useT } from '../../i18n/react'
import type { NoeudRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { Poignees } from './Poignees'

export function classesNoeud(n: NoeudRF['data']['noeud'], couleurDefaut: string, selected: boolean) {
  return [
    'esq-noeud',
    `esq-${n.type}`,
    `couleur-${n.couleur ?? couleurDefaut}`,
    n.statut ? `statut-${n.statut}` : '',
    selected ? 'esq-choisi' : '',
  ].join(' ')
}

export function Pastille({ statut }: { statut?: string }) {
  const t = useT()
  if (!statut) return null
  const titre = t(statut === 'a-valider' ? 'hypothese.aValider' : statut === 'validee' ? 'hypothese.validee' : 'hypothese.rejetee')
  return <span className={`esq-pastille statut-${statut}`} title={titre} />
}

/** Étape, décision, début et fin. */
export function NoeudForme({ id, data, selected, width, height }: NodeProps<NoeudRF>) {
  const n = data.noeud
  const ed = useEditeur()
  const l = width ?? 160, h = height ?? 64
  return (
    <div className={classesNoeud(n, 'gris', selected)} style={{ width: l, height: h }}>
      {n.type === 'etape' && (
        <NodeResizer isVisible={selected} minWidth={80} minHeight={40} onResizeEnd={(_, p) => ed.redimensionner(id, p)} />
      )}
      {n.type === 'decision' && (
        <svg className="esq-losange" width={l} height={h} viewBox={`0 0 ${l} ${h}`}>
          <polygon points={`${l / 2},1 ${l - 1},${h / 2} ${l / 2},${h - 1} 1,${h / 2}`} />
        </svg>
      )}
      <TexteEditable
        className="esq-texte"
        valeur={n.texte}
        enEdition={ed.editionId === id}
        onValider={(t) => ed.validerTexteNoeud(id, t)}
        onFin={() => ed.setEditionId(null)}
      />
      {n.acteur && <span className="esq-acteur">{n.acteur}</span>}
      <Pastille statut={n.statut} />
      <Poignees />
    </div>
  )
}
