import { useEffect, useRef, useState } from 'react'
import { useT } from '../i18n/react'
import { ChoixLangue } from './ChoixLangue'

interface Props {
  titre: string
  changerTitre: (t: string) => void
  retourListe: () => void
  nouveau: () => void
  ouvrir: () => void
  enregistrer: () => void
  fichier?: string
  sale: boolean
  exporterJSON: () => void
  copierTexteClaude: () => void
  telechargerTexteClaude: () => void
  exporterPNG: () => void
  importerFichier: () => void
  importerTexte: () => void
  importerEntites: () => void
  theme: 'clair' | 'sombre'
  basculerTheme: () => void
}

function Menu({ libelle, items }: { libelle: string; items: [string, () => void][] }) {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const fermer = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOuvert(false) }
    document.addEventListener('mousedown', fermer)
    return () => document.removeEventListener('mousedown', fermer)
  }, [ouvert])
  return (
    <div className="app-menu" ref={ref}>
      <button onClick={() => setOuvert(!ouvert)}>{libelle} ▾</button>
      {ouvert && (
        <div className="app-menu-liste">
          {items.map(([t, f]) => <button key={t} onClick={() => { setOuvert(false); f() }}>{t}</button>)}
        </div>
      )}
    </div>
  )
}

export function BarreHaut(p: Props) {
  const [titre, setTitre] = useState(p.titre)
  const t = useT()
  useEffect(() => setTitre(p.titre), [p.titre])
  return (
    <header className="app-barre">
      <button title={t('barre.mesSchemas')} onClick={p.retourListe}>☰</button>
      <input
        className="app-titre"
        value={titre}
        placeholder={t('barre.titre')}
        onChange={(e) => setTitre(e.target.value)}
        onBlur={() => { if (titre !== p.titre) p.changerTitre(titre) }}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
      />
      <span className="app-etat">{p.fichier ? `${p.fichier}${p.sale ? ` · ${t('barre.modifie')}` : ''}` : t('barre.dansNavigateur')}</span>
      <span className="app-espace" />
      <button onClick={p.nouveau}>{t('barre.nouveau')}</button>
      <button onClick={p.ouvrir}>{t('barre.ouvrir')}</button>
      <button onClick={p.enregistrer} title={t('barre.enregistrerDisque')}>{t('barre.enregistrer')}</button>
      <Menu libelle={t('barre.exporter')} items={[
        [t('barre.claudeCopier'), p.copierTexteClaude],
        [t('barre.claudeMd'), p.telechargerTexteClaude],
        ['JSON', p.exporterJSON],
        [t('barre.png'), p.exporterPNG],
      ]} />
      <Menu libelle={t('app.importer')} items={[
        [t('barre.fichierJson'), p.importerFichier],
        [t('barre.collerJson'), p.importerTexte],
        [t('barre.entites'), p.importerEntites],
      ]} />
      <ChoixLangue />
      <button title={t('barre.theme')} onClick={p.basculerTheme}>{p.theme === 'sombre' ? '☀' : '☾'}</button>
    </header>
  )
}
