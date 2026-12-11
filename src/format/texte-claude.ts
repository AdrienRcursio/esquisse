// Texte Markdown déterministe décrivant le schéma, prêt à coller dans Claude.
import { exporterSchema, natureDe } from './import-export'
import { TYPES_FLUX, type Lien, type Noeud, type Schema } from './types'
import { estCle, traduire, type Cle, type Langue, type Variables } from '../i18n'

const net = (t: string | undefined) => (t ?? '').replace(/\s*[\r\n]+\s*/g, ' ').replace(/\|/g, '/').trim()

export function texteClaude(s: Schema, langue: Langue = 'fr'): string {
  const t = (cle: Cle, vars?: Variables) => traduire(langue, cle, vars)
  const libelle = (prefixe: string, v: string) => { const c = `${prefixe}.${v}`; return estCle(c) ? t(c) : v }
  const parId = new Map(s.noeuds.map((n) => [n.id, n]))
  const estFlux = (n: Noeud | undefined) => !!n && TYPES_FLUX.includes(n.type)
  const flux = s.liens.filter((l) => natureDe(l) === 'flux' && estFlux(parId.get(l.de)) && estFlux(parId.get(l.vers)))
  const noeudsFlux = s.noeuds.filter(estFlux)

  // Départs : les débuts, sinon les nœuds de flux sans flux entrant.
  let departs = noeudsFlux.filter((n) => n.type === 'debut')
  if (!departs.length) {
    const cibles = new Set(flux.map((l) => l.vers))
    departs = noeudsFlux.filter((n) => !cibles.has(n.id))
  }

  // Parcours en largeur pour numéroter.
  const numero = new Map<string, number>()
  const ordre: Noeud[] = []
  const parcourir = (graines: Noeud[]) => {
    const file: Noeud[] = []
    for (const d of graines) if (!numero.has(d.id)) { numero.set(d.id, numero.size + 1); ordre.push(d); file.push(d) }
    while (file.length) {
      const n = file.shift()!
      for (const l of flux) {
        if (l.de !== n.id || numero.has(l.vers)) continue
        const suivant = parId.get(l.vers)!
        numero.set(suivant.id, numero.size + 1)
        ordre.push(suivant)
        file.push(suivant)
      }
    }
  }
  parcourir(departs)
  // Sans début, une boucle n'a aucune case « sans entrée » : on repart de la première case reliée non atteinte.
  if (!noeudsFlux.some((n) => n.type === 'debut')) {
    const relies = new Set(flux.flatMap((l) => [l.de, l.vers]))
    for (let n = noeudsFlux.find((x) => relies.has(x.id) && !numero.has(x.id)); n; n = noeudsFlux.find((x) => relies.has(x.id) && !numero.has(x.id)))
      parcourir([n])
  }

  const donnees = (n: Noeud, sens: 'lecture' | 'ecriture') =>
    s.liens
      .filter((l) => natureDe(l) === 'donnees' && l.sens === sens && (sens === 'lecture' ? l.vers : l.de) === n.id)
      .map((l) => {
        const e = parId.get(sens === 'lecture' ? l.de : l.vers)
        const champs = l.champs && l.champs.length ? l.champs.map(net).join(', ') : t('claude.tousChamps')
        return `${net(e?.texte)} (${champs})`
      })
      .join(' ; ')

  const details = (n: Noeud) => {
    const d = [libelle('claude.type', n.type)]
    if (n.acteur) d.push(t('claude.acteur', { nom: net(n.acteur) }))
    if (n.parent && parId.get(n.parent)) d.push(t('claude.groupe', { nom: net(parId.get(n.parent)!.texte) }))
    if (n.statut) d.push(t('claude.hypothese', { statut: libelle('claude.statut', n.statut) }))
    return d.join(' · ')
  }

  const sections: string[] = []

  const etapes: string[] = []
  for (const n of ordre) {
    const num = numero.get(n.id)!
    etapes.push(`${num}. **${net(n.texte)}** _(${details(n)})_`)
    const entree = donnees(n, 'lecture')
    const sortie = donnees(n, 'ecriture')
    if (entree) etapes.push(`   - ${t('claude.entree', { donnees: entree })}`)
    if (sortie) etapes.push(`   - ${t('claude.sortie', { donnees: sortie })}`)
    for (const l of flux.filter((x: Lien) => x.de === n.id)) {
      const cible = numero.get(l.vers)!
      const fleche = cible <= num ? t('claude.retour', { n: cible }) : `→ ${cible}`
      etapes.push(`   - ${l.texte ? `${t('claude.si', { texte: net(l.texte) })} ` : ''}${fleche}`)
    }
  }
  if (etapes.length) sections.push(`## ${t('claude.titre.etapes')}\n\n${etapes.join('\n')}\n`)

  const horsFlux = noeudsFlux.filter((n) => !numero.has(n.id))
  if (horsFlux.length)
    sections.push(`## ${t('claude.titre.horsFlux')}\n${horsFlux.map((n) => `- **${net(n.texte)}** _(${details(n)})_`).join('\n')}\n`)

  const entites = s.noeuds.filter((n) => n.type === 'entite')
  if (entites.length) {
    const lignes = [`## ${t('claude.titre.modele')}`]
    for (const e of entites) {
      lignes.push(`### ${net(e.texte)}`)
      for (const c of e.champs ?? [])
        lignes.push(`- ${net(c.nom)}${c.type ? ` (${libelle('typeChamp', c.type)})` : ''}${c.description ? ` : ${net(c.description)}` : ''}`)
    }
    const relations = s.liens.filter((l) => natureDe(l) === 'relation')
    if (relations.length) {
      lignes.push(t('claude.relations'))
      for (const r of relations)
        lignes.push(`- ${net(parId.get(r.de)?.texte)} ${r.cardinalite ?? ''} ${net(parId.get(r.vers)?.texte)}`)
    }
    sections.push(lignes.join('\n') + '\n')
  }

  // Cartes mentales : une liste imbriquée par case de départ (case qui porte des branches, ou branche sans parent).
  const enfants = new Map<string, string[]>()
  const aUnParent = new Set<string>()
  for (const l of s.liens) {
    if (natureDe(l) !== 'branche') continue
    enfants.set(l.de, [...(enfants.get(l.de) ?? []), l.vers])
    aUnParent.add(l.vers)
  }
  const racines = s.noeuds.filter((n) => (n.type !== 'branche' && enfants.has(n.id)) || (n.type === 'branche' && !aUnParent.has(n.id)))
  if (racines.length) {
    const lignes = [`## ${t('claude.titre.cartes')}`]
    const vus = new Set<string>()
    const descendre = (id: string, niveau: number) => {
      for (const e of enfants.get(id) ?? []) {
        if (vus.has(e)) continue
        vus.add(e)
        lignes.push(`${'  '.repeat(niveau)}- ${net(parId.get(e)?.texte)}`)
        descendre(e, niveau + 1)
      }
    }
    for (const r of racines) {
      vus.add(r.id)
      lignes.push(`- **${net(r.texte)}**`)
      descendre(r.id, 1)
    }
    sections.push(lignes.join('\n') + '\n')
  }

  const notes = s.noeuds.filter((n) => n.type === 'note')
  if (notes.length) sections.push(`## ${t('claude.titre.notes')}\n${notes.map((n) => `- ${net(n.texte)}`).join('\n')}\n`)

  const hypo = s.noeuds.filter((n) => n.statut === 'a-valider' || n.statut === 'rejetee')
  if (hypo.length)
    sections.push(
      `## ${t('claude.titre.hypotheses')}\n${hypo
        .map((n) => `- ${t(n.statut === 'a-valider' ? 'claude.aValider' : 'claude.rejetee', { texte: net(n.texte) })}${n.commentaire ? ` — ${net(n.commentaire)}` : ''}`)
        .join('\n')}\n`,
    )

  // La clôture du bloc est plus longue que toute suite d'accents graves présente dans le JSON.
  const json = exporterSchema(s)
  const plusLongue = Math.max(0, ...(json.match(/`+/g) ?? []).map((m) => m.length))
  const cloture = '`'.repeat(Math.max(3, plusLongue + 1))
  sections.push(`## ${t('claude.titre.json')}\n${cloture}json\n${json}\n${cloture}\n`)

  const entete = `# ${net(s.titre)}\n\n${s.description ? `${net(s.description)}\n\n` : ''}`
  return entete + sections.join('\n')
}
