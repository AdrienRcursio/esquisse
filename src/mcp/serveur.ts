// Connecteur MCP local d'Esquisse (transport stdio) : Claude lit, crée et modifie les schémas du dossier.
// Lancement : node esquisse-mcp.mjs --dossier "<dossier des schémas>" ; ESQUISSE_LANG=fr pour le texte en français.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { mkdirSync } from 'node:fs'
import { z } from 'zod'
import type { Resultat } from '../format'
import { AIDE_FORMAT } from './aide'
import { creerSchema, langueConnecteur, listerSchemas, lireSchema, modifierSchema } from './operations'

const i = process.argv.indexOf('--dossier')
const dossier = (i > 0 ? process.argv[i + 1] : undefined) ?? process.env.ESQUISSE_DOSSIER
if (!dossier) {
  console.error('Give the diagram folder: --dossier "path" (or the ESQUISSE_DOSSIER variable).')
  process.exit(1)
}
mkdirSync(dossier, { recursive: true })
const langue = langueConnecteur(process.env.ESQUISSE_LANG)

const texte = (t: string) => ({ content: [{ type: 'text' as const, text: t }] })
const repondre = (r: Resultat<string>, succes: (v: string) => string) =>
  r.ok ? texte(succes(r.valeur)) : { ...texte(`Rejected:\n- ${r.erreurs.join('\n- ')}`), isError: true }
// Claude peut passer le schéma en texte JSON ou directement en objet.
const versTexte = (s: unknown) => (typeof s === 'string' ? s : JSON.stringify(s))
const SCHEMA = z.union([z.string(), z.record(z.string(), z.any())]).describe('The complete diagram in Esquisse format (see aide_format_esquisse).')

const serveur = new McpServer({ name: 'esquisse', version: '1.1.0' })

serveur.registerTool('aide_format_esquisse', {
  title: 'Esquisse format',
  description: 'Describes the JSON format of Esquisse diagrams (boxes, links, data entities, mind maps). Read it before creating or editing a diagram.',
  annotations: { readOnlyHint: true },
}, async () => texte(AIDE_FORMAT))

serveur.registerTool('lister_schemas', {
  title: 'List diagrams',
  description: `Lists the Esquisse diagrams in the folder ${dossier}: file, title, number of boxes, last modified date.`,
  annotations: { readOnlyHint: true },
}, async () => {
  const l = listerSchemas(dossier)
  if (!l.length) return texte('No diagrams in the folder.')
  return texte(l.map((e) => (e.erreur
    ? `- ${e.fichier}: unreadable (${e.erreur})`
    : `- ${e.fichier}: "${e.titre}", ${e.cases} boxes, modified ${e.modifie}`)).join('\n'))
})

serveur.registerTool('lire_schema', {
  title: 'Read a diagram',
  description: 'Reads a diagram. forme "texte": structured description (steps in order, data in and out, data model, mind maps, hypotheses, then the JSON), ideal to build an n8n workflow or an agent. forme "json": the JSON only, to edit and send back with modifier_schema.',
  inputSchema: { fichier: z.string().describe('File name, as listed by lister_schemas.'), forme: z.enum(['texte', 'json']).default('texte') },
  annotations: { readOnlyHint: true },
}, async ({ fichier, forme }) => repondre(lireSchema(dossier, fichier, forme, langue), (v) => v))

serveur.registerTool('creer_schema', {
  title: 'Create a diagram',
  description: 'Creates a new diagram in the folder (it appears in Esquisse). Positions are optional: boxes are placed automatically. An invalid diagram is rejected with the list of errors. Returns the name of the created file.',
  inputSchema: { schema: SCHEMA },
}, async ({ schema }) => repondre(creerSchema(dossier, versTexte(schema)), (f) => `Diagram created: ${f}`))

serveur.registerTool('modifier_schema', {
  title: 'Edit a diagram',
  description: 'Replaces the content of an existing diagram with the complete diagram given (read it first with forme "json", change it, then send it all back). Existing boxes (same id) keep their position if you give none; new ones are placed automatically. If the diagram is open in Esquisse, the view updates within a few seconds.',
  inputSchema: { fichier: z.string().describe('File name, as listed by lister_schemas.'), schema: SCHEMA },
}, async ({ fichier, schema }) => repondre(modifierSchema(dossier, fichier, versTexte(schema)), (f) => `Diagram updated: ${f}`))

await serveur.connect(new StdioServerTransport())
console.error(`Esquisse connector ready (folder: ${dossier}, text language: ${langue}).`)
