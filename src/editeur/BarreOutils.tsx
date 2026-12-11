import type { TypeNoeud } from '../format'
import type { Cle } from '../i18n'
import { useT } from '../i18n/react'

export type Outil = Exclude<TypeNoeud, 'fin'> | null

const OUTILS: { type: Exclude<Outil, null>; titre: Cle; touche: string; icone: string }[] = [
  { type: 'etape', titre: 'outil.etape', touche: 'E', icone: '▭' },
  { type: 'decision', titre: 'outil.decision', touche: 'D', icone: '◇' },
  { type: 'debut', titre: 'outil.debutFin', touche: 'O', icone: '⬭' },
  { type: 'entite', titre: 'outil.entite', touche: 'B', icone: '⛁' },
  { type: 'idee', titre: 'outil.carte', touche: 'M', icone: '✺' },
  { type: 'note', titre: 'outil.note', touche: 'N', icone: '🗒' },
  { type: 'groupe', titre: 'outil.groupe', touche: 'G', icone: '⬚' },
]

interface Props {
  outil: Outil
  setOutil: (o: Outil) => void
  annuler: () => void
  retablir: () => void
  peutAnnuler: boolean
  peutRetablir: boolean
  remettreEnOrdre: () => void
  /** Présent seulement quand le schéma a des groupes (couloirs). */
  rangerParCouloir?: () => void
}

export function BarreOutils(p: Props) {
  const t = useT()
  return (
    <nav className="esq-barre-outils">
      <button title={t('outil.selection')} className={p.outil === null ? 'actif' : ''} onClick={() => p.setOutil(null)}>↖</button>
      {OUTILS.map((o) => (
        <button
          key={o.type}
          title={`${t(o.titre)} (${o.touche})`}
          className={p.outil === o.type ? 'actif' : ''}
          onClick={() => p.setOutil(p.outil === o.type ? null : o.type)}
        >
          {o.icone}
        </button>
      ))}
      <span className="esq-separateur" />
      <button title={t('outil.annuler')} disabled={!p.peutAnnuler} onClick={p.annuler}>↶</button>
      <button title={t('outil.retablir')} disabled={!p.peutRetablir} onClick={p.retablir}>↷</button>
      <button title={t('outil.ordre')} onClick={p.remettreEnOrdre}>⇶</button>
      {p.rangerParCouloir && (
        <button title={t('outil.couloirs')} onClick={p.rangerParCouloir}>☰</button>
      )}
    </nav>
  )
}
