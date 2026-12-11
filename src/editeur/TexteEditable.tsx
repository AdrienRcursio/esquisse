import { useEffect, useLayoutEffect, useRef, useState } from 'react'

interface Props {
  valeur: string
  enEdition: boolean
  onValider: (t: string) => void
  onFin: () => void
  className?: string
  multiligne?: boolean
  placeholder?: string
  /** Tab pendant la saisie : valide le texte puis appelle cette fonction (carte mentale : branche enfant). */
  onTab?: () => void
}

/** Texte affiché, ou zone de saisie quand il est en édition. Entrée valide, Maj+Entrée = retour à la ligne, Échap annule. */
export function TexteEditable({ valeur, enEdition, onValider, onFin, className, multiligne = true, placeholder, onTab }: Props) {
  const [brouillon, setBrouillon] = useState(valeur)
  const ref = useRef<HTMLTextAreaElement>(null)
  const termine = useRef(false)

  // À l'entrée en édition, le brouillon repart du texte actuel (mis à jour pendant le rendu, avant le focus).
  const [etaitEnEdition, setEtaitEnEdition] = useState(enEdition)
  if (enEdition !== etaitEnEdition) {
    setEtaitEnEdition(enEdition)
    if (enEdition) setBrouillon(valeur)
  }
  useEffect(() => {
    if (enEdition) termine.current = false
  }, [enEdition])

  // Focus immédiat (avant l'affichage) pour ne perdre aucune frappe après la création d'une case.
  useLayoutEffect(() => {
    if (enEdition && ref.current) {
      ref.current.focus({ preventScroll: true })
      ref.current.select()
    }
  }, [enEdition])

  if (!enEdition) {
    return <div className={className}>{valeur || <span className="esq-vide">{placeholder}</span>}</div>
  }

  const fin = (valider: boolean) => {
    if (termine.current) return
    termine.current = true
    if (valider && brouillon !== valeur) onValider(brouillon)
    onFin()
  }

  return (
    <textarea
      ref={ref}
      className={`${className ?? ''} esq-saisie nodrag nowheel nopan`}
      value={brouillon}
      rows={multiligne ? Math.max(1, brouillon.split('\n').length) : 1}
      onChange={(e) => setBrouillon(e.target.value)}
      onBlur={() => fin(true)}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter' && (!e.shiftKey || !multiligne)) { e.preventDefault(); fin(true) }
        if (e.key === 'Escape') { e.preventDefault(); fin(false) }
        if (e.key === 'Tab' && onTab) { e.preventDefault(); fin(true); onTab() }
      }}
    />
  )
}
