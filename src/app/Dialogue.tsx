import { tr } from '../i18n/react'
import type { ReactNode } from 'react'

export function Dialogue({ titre, children, onFermer }: { titre: string; children: ReactNode; onFermer: () => void }) {
  return (
    <div className="app-voile" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer() }}>
      <div className="app-dialogue" role="dialog" aria-label={titre}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onFermer() }}>
        <div className="app-dialogue-tete">
          <h2>{titre}</h2>
          <button className="app-fermer" title={tr('app.fermer')} onClick={onFermer}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
