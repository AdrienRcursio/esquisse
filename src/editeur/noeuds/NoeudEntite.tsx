import type { NodeProps } from '@xyflow/react'
import { idChamp, useEditeur } from '../contexte'
import type { NoeudRF } from '../conversion'
import { TexteEditable } from '../TexteEditable'
import { classesNoeud, Pastille } from './NoeudForme'
import { Poignees } from './Poignees'
import { useT } from '../../i18n/react'

const LARGEUR_BOITE = 130
const HAUTEUR_BOITE = 52
const LIGNE = 32
const DEBUT_CHAMPS = 175

/** Entité de données : cylindre compact, ou vue détaillée avec les champs en branches courbes. */
export function NoeudEntite({ id, data, selected, width, height }: NodeProps<NoeudRF>) {
  const t = useT()
  const n = data.noeud
  const ed = useEditeur()
  const l = width ?? 140, h = height ?? 90
  const texte = (
    <TexteEditable
      className="esq-texte"
      valeur={n.texte}
      multiligne={false}
      enEdition={ed.editionId === id}
      onValider={(t) => ed.validerTexteNoeud(id, t)}
      onFin={() => ed.setEditionId(null)}
    />
  )

  if (n.affichage !== 'detail') {
    const ry = 11
    return (
      <div className={classesNoeud(n, 'bleu', selected) + ' esq-cylindre'} style={{ width: l, height: h }}>
        <svg className="esq-forme" width={l} height={h} viewBox={`0 0 ${l} ${h}`}>
          <path d={`M1,${ry} V${h - ry} A${l / 2 - 1},${ry - 1} 0 0 0 ${l - 1},${h - ry} V${ry}`} />
          <ellipse cx={l / 2} cy={ry} rx={l / 2 - 1} ry={ry - 1} />
        </svg>
        <div className="esq-contenu-cylindre">{texte}</div>
        <Pastille statut={n.statut} />
        <Poignees />
      </div>
    )
  }

  const champs = n.champs ?? []
  const decalage = (h - champs.length * LIGNE) / 2
  const cy = h / 2
  const boiteY = cy - HAUTEUR_BOITE / 2
  return (
    <div className={classesNoeud(n, 'bleu', selected) + ' esq-detail'} style={{ width: l, height: h }}>
      <svg className="esq-branches" width={l} height={h}>
        {champs.map((c, i) => {
          const fy = decalage + i * LIGNE + LIGNE / 2
          return (
            <path key={c.nom} d={`M${LARGEUR_BOITE},${cy} C${LARGEUR_BOITE + 30},${cy} ${DEBUT_CHAMPS - 40},${fy} ${DEBUT_CHAMPS - 8},${fy}`} />
          )
        })}
      </svg>
      <div className="esq-boite-entite" style={{ top: boiteY, width: LARGEUR_BOITE, height: HAUTEUR_BOITE }}>
        {texte}
      </div>
      {champs.map((c, i) => (
        <div
          key={c.nom}
          className="esq-champ"
          style={{ top: decalage + i * LIGNE, left: DEBUT_CHAMPS, height: LIGNE }}
          title={[c.type, c.description].filter(Boolean).join(' · ') || undefined}
          onDoubleClick={(e) => { e.stopPropagation(); ed.setEditionId(idChamp(id, c.nom)) }}
        >
          <TexteEditable
            valeur={c.nom}
            multiligne={false}
            enEdition={ed.editionId === idChamp(id, c.nom)}
            onValider={(t) => ed.renommerChamp(id, c.nom, t)}
            onFin={() => ed.setEditionId(null)}
          />
        </div>
      ))}
      {champs.length === 0 && (
        <div className="esq-champ esq-vide" style={{ top: cy - LIGNE / 2, left: DEBUT_CHAMPS, height: LIGNE }}>{t('entite.aucunChamp')}</div>
      )}
      <Pastille statut={n.statut} />
      <Poignees
        styles={{
          haut: { left: LARGEUR_BOITE / 2, top: boiteY },
          bas: { left: LARGEUR_BOITE / 2, top: boiteY + HAUTEUR_BOITE, bottom: 'auto' },
          droite: { left: LARGEUR_BOITE, right: 'auto' },
        }}
      />
    </div>
  )
}
