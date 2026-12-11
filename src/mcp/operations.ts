// Opérations du connecteur MCP sur le dossier de schémas (Node uniquement).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import {
  EXTENSION_SCHEMA, exporterSchema, importerSchema, nomFichierSchema, placerManquants, texteClaude,
  type Resultat, type Schema,
} from '../format'
import type { Langue } from '../i18n'

/** Langue du texte rendu par lire_schema : français si ESQUISSE_LANG vaut « fr » (casse et espaces ignorés), anglais sinon. */
export function langueConnecteur(env: string | undefined): Langue {
  return env?.trim().toLowerCase() === 'fr' ? 'fr' : 'en'
}

// Messages du connecteur : toujours en anglais (Claude répond dans la langue de l'utilisateur).
export interface EntreeDossier { fichier: string; titre?: string; cases?: number; modifie: string; erreur?: string }

const ko = (m: string): Resultat<never> => ({ ok: false, erreurs: [m] })

/** Seul un nom simple de fichier .esquisse.json du dossier est accepté (pas de chemin). */
function cheminSur(dossier: string, fichier: string): Resultat<string> {
  if (basename(fichier) !== fichier || !fichier.endsWith(EXTENSION_SCHEMA))
    return ko(`File name rejected: "${fichier}". Give only a file name ending with ${EXTENSION_SCHEMA}, as listed by lister_schemas.`)
  return { ok: true, valeur: join(dossier, fichier) }
}

export function listerSchemas(dossier: string): EntreeDossier[] {
  return readdirSync(dossier)
    .filter((f) => f.endsWith(EXTENSION_SCHEMA))
    .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
    .map((fichier) => {
      const chemin = join(dossier, fichier)
      const modifie = statSync(chemin).mtime.toISOString()
      const r = importerSchema(readFileSync(chemin, 'utf8'), 'en')
      return r.ok
        ? { fichier, titre: r.valeur.titre, cases: r.valeur.noeuds.length, modifie }
        : { fichier, modifie, erreur: r.erreurs.join(' ; ') }
    })
}

export function lireSchema(dossier: string, fichier: string, forme: 'texte' | 'json', langue: Langue = 'en'): Resultat<string> {
  const c = cheminSur(dossier, fichier)
  if (!c.ok) return c
  if (!existsSync(c.valeur)) return ko(`File not found: "${fichier}".`)
  const r = importerSchema(readFileSync(c.valeur, 'utf8'), 'en')
  if (!r.ok) return r
  return { ok: true, valeur: forme === 'texte' ? texteClaude(r.valeur, langue) : exporterSchema(r.valeur) }
}

function ecrire(chemin: string, s: Schema) {
  writeFileSync(chemin, exporterSchema(s) + '\n', 'utf8')
}

export function creerSchema(dossier: string, json: string): Resultat<string> {
  const r = importerSchema(json, 'en')
  if (!r.ok) return r
  const nom = nomFichierSchema(r.valeur.titre)
  let fichier = nom
  for (let i = 2; existsSync(join(dossier, fichier)); i++) fichier = nom.replace(EXTENSION_SCHEMA, ` (${i})${EXTENSION_SCHEMA}`)
  ecrire(join(dossier, fichier), placerManquants(r.valeur))
  return { ok: true, valeur: fichier }
}

export function modifierSchema(dossier: string, fichier: string, json: string): Resultat<string> {
  const c = cheminSur(dossier, fichier)
  if (!c.ok) return c
  if (!existsSync(c.valeur)) return ko(`File not found: "${fichier}". Use creer_schema for a new diagram.`)
  const r = importerSchema(json, 'en')
  if (!r.ok) return r
  // Les cases déjà présentes gardent leur position (et leur taille) si le nouveau JSON n'en donne pas.
  const avant = importerSchema(readFileSync(c.valeur, 'utf8'), 'en')
  const anciens = new Map(avant.ok ? avant.valeur.noeuds.map((n) => [n.id, n]) : [])
  const s: Schema = {
    ...r.valeur,
    noeuds: r.valeur.noeuds.map((n) => {
      const a = anciens.get(n.id)
      if (!a) return n
      return { ...n, position: n.position ?? a.position, ...(n.taille ?? a.taille ? { taille: n.taille ?? a.taille } : {}) }
    }),
  }
  ecrire(c.valeur, placerManquants(s))
  return { ok: true, valeur: fichier }
}
