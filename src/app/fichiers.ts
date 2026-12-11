// Enregistrement et ouverture de fichiers sur disque.
// Utilise l'API d'accès aux fichiers de Chrome et Edge quand elle existe, sinon un téléchargement classique.
import { exporterSchema, type Schema } from '../format'
import { tr } from '../i18n/react'

type Poignee = FileSystemFileHandle
const w = window as any

export const nomDeFichier = (titre: string) =>
  `${(titre.trim() || 'schema').replace(/[\\/:*?"<>|]+/g, '-')}.esquisse.json`

const types = () => [{ description: tr('app.typeFichier'), accept: { 'application/json': ['.json'] } }]

export function telechargerTexte(nom: string, contenu: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contenu], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Enregistre le schéma ; renvoie la poignée du fichier (ou null après un simple téléchargement ou une annulation). */
export async function enregistrerFichier(s: Schema, poignee?: Poignee): Promise<{ poignee: Poignee | null; nom: string } | null> {
  const contenu = exporterSchema(s)
  if (!poignee && typeof w.showSaveFilePicker !== 'function') {
    const nom = nomDeFichier(s.titre)
    telechargerTexte(nom, contenu, 'application/json')
    return { poignee: null, nom }
  }
  try {
    const p: Poignee = poignee ?? (await w.showSaveFilePicker({ suggestedName: nomDeFichier(s.titre), types: types() }))
    const flux = await (p as any).createWritable()
    await flux.write(contenu)
    await flux.close()
    return { poignee: p, nom: p.name }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null
    throw e
  }
}

export async function ouvrirFichier(): Promise<{ texte: string; nom: string; poignee?: Poignee } | null> {
  if (typeof w.showOpenFilePicker === 'function') {
    try {
      const [p]: Poignee[] = await w.showOpenFilePicker({ types: types(), multiple: false })
      const f = await p.getFile()
      return { texte: await f.text(), nom: f.name, poignee: p }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return null
      throw e
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = async () => {
      const f = input.files?.[0]
      resolve(f ? { texte: await f.text(), nom: f.name } : null)
    }
    input.click()
  })
}

/** Copie dans le presse-papiers, avec une solution de repli pour les pages ouvertes en fichier local. */
export async function copierTexte(t: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t)
    return true
  } catch {
    const zone = document.createElement('textarea')
    zone.value = t
    zone.style.position = 'fixed'
    zone.style.opacity = '0'
    document.body.appendChild(zone)
    zone.select()
    const ok = document.execCommand('copy')
    zone.remove()
    return ok
  }
}
