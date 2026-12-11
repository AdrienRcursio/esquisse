// Dossier de schémas (dossier synchronisé : OneDrive, Dropbox…) : accès par l'API d'accès aux fichiers de Chrome et Edge.
// La poignée du dossier est gardée dans IndexedDB pour être retrouvée au lancement suivant.
import { langueCourante } from '../i18n/react'
import { EXTENSION_SCHEMA, importerSchema, nomFichierSchema } from '../format'

export type Dossier = FileSystemDirectoryHandle
export interface EntreeFichier { fichier: string; titre: string; maj: string; erreur?: string }

const w = window as any
export const dossierPossible = () => typeof w.showDirectoryPicker === 'function'

function base(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('esquisse', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('poignees')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })
}

export async function memoriserDossier(d: Dossier | null): Promise<void> {
  const db = await base()
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction('poignees', 'readwrite')
    if (d) t.objectStore('poignees').put(d, 'dossier')
    else t.objectStore('poignees').delete('dossier')
    t.oncomplete = () => resolve()
    t.onerror = () => reject(t.error)
  })
}

export async function retrouverDossier(): Promise<Dossier | null> {
  try {
    const db = await base()
    return await new Promise((resolve) => {
      const r = db.transaction('poignees').objectStore('poignees').get('dossier')
      r.onsuccess = () => resolve((r.result as Dossier) ?? null)
      r.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

/** 'granted' : utilisable ; 'prompt' : un clic de l'utilisateur est nécessaire (après redémarrage du navigateur). */
export async function permission(d: Dossier, demander = false): Promise<PermissionState> {
  const h = d as any
  if (typeof h.queryPermission !== 'function') return 'granted'
  const etat: PermissionState = await h.queryPermission({ mode: 'readwrite' })
  if (etat === 'granted' || !demander) return etat
  return h.requestPermission({ mode: 'readwrite' })
}

export async function choisirDossier(): Promise<Dossier | null> {
  try {
    return await w.showDirectoryPicker({ id: 'esquisse', mode: 'readwrite' })
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null
    throw e
  }
}

export async function listerDossier(d: Dossier): Promise<EntreeFichier[]> {
  const res: EntreeFichier[] = []
  for await (const [nom, h] of (d as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
    if (h.kind !== 'file' || !nom.endsWith(EXTENSION_SCHEMA)) continue
    const f = await (h as FileSystemFileHandle).getFile()
    const r = importerSchema(await f.text(), langueCourante())
    res.push(r.ok
      ? { fichier: nom, titre: r.valeur.titre, maj: new Date(f.lastModified).toISOString() }
      : { fichier: nom, titre: nom, maj: new Date(f.lastModified).toISOString(), erreur: r.erreurs[0] })
  }
  return res.sort((a, b) => b.maj.localeCompare(a.maj))
}

export async function lireFichier(d: Dossier, nom: string): Promise<string> {
  return (await (await d.getFileHandle(nom)).getFile()).text()
}

// Les écritures sont enchaînées pour qu'une écriture lente ne passe pas après une plus récente.
let file: Promise<unknown> = Promise.resolve()
export function ecrireFichier(d: Dossier, nom: string, contenu: string): Promise<void> {
  const suite = file.then(async () => {
    const flux = await (await d.getFileHandle(nom, { create: true }) as any).createWritable()
    await flux.write(contenu)
    await flux.close()
  })
  file = suite.catch(() => {})
  return suite
}

/** Nom libre dans le dossier, tiré du titre : « Titre.esquisse.json », sinon « Titre (2).esquisse.json »… */
export async function nomLibre(d: Dossier, titre: string): Promise<string> {
  const nom = nomFichierSchema(titre)
  const existe = async (n: string) => d.getFileHandle(n).then(() => true, () => false)
  let essai = nom
  for (let i = 2; await existe(essai); i++) essai = nom.replace(EXTENSION_SCHEMA, ` (${i})${EXTENSION_SCHEMA}`)
  return essai
}

export async function supprimerFichier(d: Dossier, nom: string): Promise<void> {
  await d.removeEntry(nom)
}
