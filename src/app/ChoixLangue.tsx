import { LANGUES } from '../i18n'
import { useLangue, useT } from '../i18n/react'

/** Deux boutons FR / EN ; le choix est retenu par le navigateur. */
export function ChoixLangue() {
  const [langue, changer] = useLangue()
  const t = useT()
  return (
    <div className="app-langue" role="group" aria-label={t('langue.choix')}>
      {LANGUES.map((l) => (
        <button key={l} aria-pressed={l === langue} className={l === langue ? 'actif' : ''} onClick={() => changer(l)}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
