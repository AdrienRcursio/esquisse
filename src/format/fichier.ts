/** Nom de fichier d'un schéma, tiré de son titre (caractères interdits sous Windows remplacés). */
export function nomFichierSchema(titre: string): string {
  const base = titre.trim().replace(/\s*[\\/:*?"<>|]+\s*/g, ' - ').replace(/\s+/g, ' ').trim()
  return `${base || 'schema'}.esquisse.json`
}

export const EXTENSION_SCHEMA = '.esquisse.json'
