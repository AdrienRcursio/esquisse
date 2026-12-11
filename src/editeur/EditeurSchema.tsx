import {
  Background, BackgroundVariant, ConnectionMode, Controls, ReactFlow, ReactFlowProvider, SelectionMode, useReactFlow,
  type Connection, type EdgeChangeset, type FinalConnectionState, type NodeChangeset, type OnSelectionChangeParams,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ajouterBranche, ajouterNoeud, assainir, connecter, libererCotes, creerHistorique, deplacerNoeuds, dupliquer, modifierLien, modifierNoeud, placerManquants,
  placerTout, rangerParCouloir, renommerChamp, supprimerElements, tailleDe, TAILLES_DEFAUT, validerSchema,
  type Lien, type Noeud, type Schema,
} from '../format'
import { estCle } from '../i18n'
import { langueCourante, tr } from '../i18n/react'
import { BarreOutils, type Outil } from './BarreOutils'
import { EditeurContexte, type ActionsEditeur } from './contexte'
import { positionAbsolue, versReactFlow, type LienRF, type NoeudRF } from './conversion'
import { LienBranche } from './liens/LienBranche'
import { LienDonnees } from './liens/LienDonnees'
import { LienFlux } from './liens/LienFlux'
import { LienRelation } from './liens/LienRelation'
import { mesurerBranche, NoeudBranche, NoeudIdee } from './noeuds/NoeudCarte'
import { NoeudEntite } from './noeuds/NoeudEntite'
import { NoeudForme } from './noeuds/NoeudForme'
import { NoeudGroupe } from './noeuds/NoeudGroupe'
import { NoeudNote } from './noeuds/NoeudNote'
import { Panneau } from './Panneau'
import { actionPourTouche } from './raccourcis'
import './theme.css'

const nodeTypes = {
  etape: NoeudForme, decision: NoeudForme, debut: NoeudForme, fin: NoeudForme,
  note: NoeudNote, groupe: NoeudGroupe, entite: NoeudEntite, idee: NoeudIdee, branche: NoeudBranche,
}
const edgeTypes = { flux: LienFlux, relation: LienRelation, donnees: LienDonnees, branche: LienBranche }

/** Texte d'une case créée à la main, dans la langue affichée au moment de la création. */
const texteDefaut = (type: string) => { const c = `defaut.${type}`; return estCle(c) ? tr(c) : '' }

export interface EditeurSchemaProps {
  schema: Schema
  onChange: (s: Schema) => void
  theme?: 'clair' | 'sombre'
}

/** Éditeur de schéma. Il ne connaît que le schéma : le stockage appartient à l'application qui l'utilise. */
export function EditeurSchema(props: EditeurSchemaProps) {
  return (
    <ReactFlowProvider>
      <Interne {...props} />
    </ReactFlowProvider>
  )
}

type PressePapiers = { noeuds: Noeud[]; liens: Lien[]; collages: number }

function Interne({ schema, onChange, theme = 'clair' }: EditeurSchemaProps) {
  const rf = useReactFlow<NoeudRF, LienRF>()
  const hist = useRef(creerHistorique(schema))
  const [, forcerRendu] = useState(0)
  const [selection, setSelection] = useState<string[]>([])
  const [outil, setOutil] = useState<Outil>(null)
  const [editionId, setEditionId] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const pressePapiers = useRef<PressePapiers | null>(null)
  // Cadrage automatique seulement si le schéma a déjà des cases (sinon la vue sauterait à la première case créée).
  const [cadrerAuDepart] = useState(() => schema.noeuds.length > 0)
  const [nodes, setNodes] = useState<NoeudRF[]>([])
  const [edges, setEdges] = useState<LienRF[]>([])

  const signaler = useCallback((m: string) => setErreur(m), [])
  useEffect(() => {
    if (!erreur) return
    const t = setTimeout(() => setErreur(null), 4000)
    return () => clearTimeout(t)
  }, [erreur])

  // Toute modification est validée : un schéma invalide n'est jamais transmis (ni stocké, ni exporté).
  const commit = useCallback((s: Schema) => {
    const r = validerSchema(s, langueCourante())
    if (!r.ok) {
      console.error('Modification refusée : schéma invalide', r.erreurs)
      setErreur(tr('editeur.refuse', { erreur: r.erreurs[0] }))
      return
    }
    hist.current.pousser(s)
    forcerRendu((x) => x + 1)
    onChange(s)
  }, [onChange])

  // Changement venu de l'extérieur (titre, import d'entités…) : on l'ajoute à l'historique.
  // Les cases sans position (schéma écrit par un agent, entités importées) sont placées automatiquement,
  // sans créer d'étape d'annulation propre au placement.
  useEffect(() => {
    const aPlacer = schema.noeuds.some((n) => !n.position || (n.type === 'groupe' && !n.taille))
    const place = aPlacer ? placerManquants(schema) : schema
    if (schema !== hist.current.present()) { hist.current.pousser(place); forcerRendu((x) => x + 1) }
    else if (place !== schema) hist.current.remplacer(place)
    if (place !== schema) onChange(place)
  }, [schema, onChange])

  // Le schéma est la source de vérité : nœuds et liens React Flow en sont dérivés.
  // Effet « de mise en page » (synchrone) : une case créée est affichée, et sa zone de saisie prête,
  // avant que le navigateur traite la frappe suivante.
  useLayoutEffect(() => {
    const r = versReactFlow(schema, selection, mesurerBranche)
    setNodes(r.nodes)
    setEdges(r.edges)
  }, [schema, selection])

  const annuler = useCallback(() => {
    const v = hist.current.annuler()
    if (v) { forcerRendu((x) => x + 1); onChange(v) }
  }, [onChange])
  const retablir = useCallback(() => {
    const v = hist.current.retablir()
    if (v) { forcerRendu((x) => x + 1); onChange(v) }
  }, [onChange])

  // Carte mentale : part du dernier schéma validé (le texte saisi juste avant un Tab vient d'y être enregistré).
  const creerBranche = useCallback((idReference: string, mode: 'enfant' | 'soeur') => {
    const r = ajouterBranche(hist.current.present(), idReference, mode)
    if (!r.id) return
    commit(r.schema)
    setSelection([r.id])
    setEditionId(r.id)
  }, [commit])

  const onNodesChange = useCallback((c: NodeChangeset<NoeudRF>) => setNodes((ns) => c.applyTo(ns)), [])
  const onEdgesChange = useCallback((c: EdgeChangeset<LienRF>) => setEdges((es) => c.applyTo(es)), [])
  const onSelectionChange = useCallback(({ nodes: n, edges: e }: OnSelectionChangeParams) => {
    const ids = [...n.map((x) => x.id), ...e.map((x) => x.id)]
    setSelection((avant) => (avant.length === ids.length && avant.every((x, i) => x === ids[i]) ? avant : ids))
  }, [])

  const creer = useCallback((type: Exclude<Outil, null>, centre: { x: number; y: number }) => {
    const t = TAILLES_DEFAUT[type]
    const n: Omit<Noeud, 'id'> = { type, texte: texteDefaut(type), position: { x: Math.round(centre.x - t.l / 2), y: Math.round(centre.y - t.h / 2) } }
    if (type === 'groupe') n.taille = { ...t }
    return ajouterNoeud(schema, n)
  }, [schema])

  const onPaneClick = useCallback((e: React.MouseEvent) => {
    setEditionId(null)
    if (!outil) return
    const { schema: s, id } = creer(outil, rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))
    commit(s)
    setSelection([id])
    setEditionId(id)
    setOutil(null)
  }, [outil, creer, rf, commit])

  // Les points d'attache ne sont pas mémorisés : ils sont choisis selon la position des cases,
  // pour que la flèche reste directe quand on déplace les cases.
  const onConnect = useCallback((c: Connection) => {
    const r = connecter(schema, c.source, c.target, undefined, langueCourante())
    if (r.ok) commit(r.valeur.schema)
    else signaler(r.erreurs[0])
  }, [schema, commit, signaler])

  // Relâcher une flèche dans le vide crée une étape reliée ; sur le corps d'une case, la relie à cette case.
  const onConnectEnd = useCallback((e: MouseEvent | TouchEvent, etat: FinalConnectionState) => {
    if (etat.isValid || !etat.fromNode) return
    const pt = 'changedTouches' in e ? e.changedTouches[0] : e
    const cible = document.elementFromPoint(pt.clientX, pt.clientY)?.closest('.react-flow__node')?.getAttribute('data-id')
    if (cible && cible !== etat.fromNode.id) {
      const r = connecter(schema, etat.fromNode.id, cible, undefined, langueCourante())
      if (r.ok) commit(r.valeur.schema)
      else signaler(r.erreurs[0])
      return
    }
    if (cible) return
    // Depuis une carte mentale, on crée une branche ; sinon une étape.
    const depuisCarte = ['idee', 'branche'].includes(etat.fromNode.type ?? '')
    const { schema: s1, id } = creer(depuisCarte ? 'branche' : 'etape', rf.screenToFlowPosition({ x: pt.clientX, y: pt.clientY }))
    const r = connecter(s1, etat.fromNode.id, id, undefined, langueCourante())
    if (!r.ok) { signaler(r.erreurs[0]); return }
    commit(r.valeur.schema)
    setSelection([id])
    setEditionId(id)
  }, [schema, creer, rf, commit, signaler])

  // Fin d'un déplacement : positions absolues, puis rattachement éventuel à un groupe.
  const onNodeDragStop = useCallback((_: unknown, __: NoeudRF, deplaces: NoeudRF[]) => {
    const positions: Record<string, { x: number; y: number }> = {}
    const courant = new Map(nodes.map((n) => [n.id, n]))
    for (const d of deplaces) {
      const p = positionAbsolue(schema, d.id, d.position)
      positions[d.id] = { x: Math.round(p.x), y: Math.round(p.y) }
    }
    for (const d of deplaces) {
      if (d.type !== 'groupe') continue
      for (const n of schema.noeuds) {
        if (n.parent !== d.id || positions[n.id]) continue
        const rel = courant.get(n.id)?.position ?? { x: 0, y: 0 }
        positions[n.id] = { x: positions[d.id].x + rel.x, y: positions[d.id].y + rel.y }
      }
    }
    let s = libererCotes(deplacerNoeuds(schema, positions), Object.keys(positions))
    const groupes = s.noeuds.filter((n) => n.type === 'groupe' && n.position)
    for (const d of deplaces) {
      if (d.type === 'groupe') continue
      const n = s.noeuds.find((x) => x.id === d.id)!
      const t = tailleDe(n)
      const cx = n.position!.x + t.l / 2, cy = n.position!.y + t.h / 2
      const g = groupes.find((g) => {
        const tg = tailleDe(g)
        return cx >= g.position!.x && cx <= g.position!.x + tg.l && cy >= g.position!.y && cy <= g.position!.y + tg.h
      })
      if ((g?.id ?? undefined) !== n.parent) s = modifierNoeud(s, n.id, { parent: g?.id })
    }
    commit(s)
  }, [nodes, schema, commit])

  const actions: ActionsEditeur = useMemo(() => ({
    editionId,
    setEditionId,
    validerTexteNoeud: (id, texte) => commit(modifierNoeud(schema, id, { texte })),
    validerTexteLien: (id, texte) => commit(modifierLien(schema, id, { texte: texte.trim() || undefined })),
    renommerChamp: (idEntite, ancien, nouveau) => {
      const s = renommerChamp(schema, idEntite, ancien, nouveau)
      if (s === schema) signaler(tr('editeur.champInvalide'))
      else commit(s)
    },
    redimensionner: (id, p) => {
      const abs = positionAbsolue(schema, id, { x: p.x, y: p.y })
      commit(modifierNoeud(schema, id, { position: abs, taille: { l: Math.round(p.width), h: Math.round(p.height) } }))
    },
    creerBranche,
  }), [editionId, schema, commit, signaler, creerBranche])

  // Raccourcis clavier.
  useEffect(() => {
    const gerer = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement
      const dansSaisie = !!cible.closest?.('input, textarea, select, [contenteditable="true"]')
      const a = actionPourTouche({ key: e.key, ctrlKey: e.ctrlKey || e.metaKey, shiftKey: e.shiftKey, dansSaisie })
      if (!a) return
      e.preventDefault()
      const noeudsChoisis = selection.filter((id) => schema.noeuds.some((n) => n.id === id))
      switch (a) {
        case 'outil-etape': setOutil('etape'); break
        case 'outil-decision': setOutil('decision'); break
        case 'outil-debut': setOutil('debut'); break
        case 'outil-note': setOutil('note'); break
        case 'outil-groupe': setOutil('groupe'); break
        case 'outil-entite': setOutil('entite'); break
        case 'outil-idee': setOutil('idee'); break
        case 'branche-enfant':
          if (noeudsChoisis.length === 1 && selection.length === 1) creerBranche(noeudsChoisis[0], 'enfant')
          break
        case 'branche-soeur': {
          // Entrée : branche sœur sur une branche ; sur une autre case, édition de son texte.
          if (noeudsChoisis.length !== 1 || selection.length !== 1) break
          const n = schema.noeuds.find((x) => x.id === noeudsChoisis[0])!
          if (n.type === 'branche') creerBranche(n.id, 'soeur')
          else setEditionId(n.id)
          break
        }
        case 'annuler': annuler(); break
        case 'retablir': retablir(); break
        case 'echap': setOutil(null); setEditionId(null); setSelection([]); break
        case 'supprimer':
          if (selection.length) { commit(supprimerElements(schema, selection)); setSelection([]) }
          break
        case 'dupliquer':
          if (noeudsChoisis.length) {
            const r = dupliquer(schema, noeudsChoisis)
            commit(r.schema)
            setSelection(r.ids)
          }
          break
        case 'copier': {
          if (!noeudsChoisis.length) break
          const ids = new Set(noeudsChoisis)
          pressePapiers.current = {
            noeuds: structuredClone(schema.noeuds.filter((n) => ids.has(n.id))),
            liens: structuredClone(schema.liens.filter((l) => ids.has(l.de) && ids.has(l.vers))),
            collages: 0,
          }
          break
        }
        case 'coller': {
          const pp = pressePapiers.current
          if (!pp) break
          pp.collages += 1
          // Les éléments copiés absents du schéma (supprimés depuis) y sont remis le temps de la duplication.
          const presents = new Set(schema.noeuds.map((n) => n.id))
          const absents = pp.noeuds.filter((n) => !presents.has(n.id))
          const liensPresents = new Set(schema.liens.map((l) => l.id))
          const tmp: Schema = {
            ...schema,
            noeuds: [...schema.noeuds, ...absents],
            liens: [...schema.liens, ...pp.liens.filter((l) => !liensPresents.has(l.id) && absents.some((n) => n.id === l.de || n.id === l.vers))],
          }
          const r = dupliquer(tmp, pp.noeuds.map((n) => n.id), { x: 40 * pp.collages, y: 40 * pp.collages })
          // Le presse-papiers peut citer un champ renommé ou un groupe supprimé depuis la copie.
          const s = assainir(absents.length ? supprimerElements(r.schema, absents.map((n) => n.id)) : r.schema)
          commit(s)
          setSelection(r.ids)
          break
        }
      }
    }
    window.addEventListener('keydown', gerer)
    return () => window.removeEventListener('keydown', gerer)
  }, [schema, selection, commit, annuler, retablir, creerBranche])

  return (
    <EditeurContexte.Provider value={actions}>
      <div className={`esq-editeur ${outil ? 'esq-mode-creation' : ''}`}>
        <BarreOutils
          outil={outil}
          setOutil={setOutil}
          annuler={annuler}
          retablir={retablir}
          peutAnnuler={hist.current.peutAnnuler()}
          peutRetablir={hist.current.peutRetablir()}
          remettreEnOrdre={() => { commit(libererCotes(placerTout(schema), schema.noeuds.map((n) => n.id))); setTimeout(() => rf.fitView({ padding: 0.15, duration: 300 }), 50) }}
          rangerParCouloir={schema.noeuds.some((n) => n.type === 'groupe')
            ? () => { commit(rangerParCouloir(schema)); setTimeout(() => rf.fitView({ padding: 0.15, duration: 300 }), 50) }
            : undefined}
        />
        <div className="esq-canevas">
          <ReactFlow<NoeudRF, LienRF>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onSelectionChange={onSelectionChange}
            onConnect={onConnect}
            onConnectEnd={onConnectEnd}
            onNodeDragStop={onNodeDragStop}
            onNodeDoubleClick={(_, n) => setEditionId(n.id)}
            onEdgeDoubleClick={(_, e) => { if (e.type !== 'donnees') setEditionId(e.id) }}
            onPaneClick={onPaneClick}
            connectionMode={ConnectionMode.Loose}
            forceColorMode={theme === 'sombre' ? 'dark' : 'light'}
            deleteKeyCode={null}
            // Glisser sur le fond déplace la vue ; Maj + glisser trace un rectangle de sélection.
            panOnDrag
            selectionKeyCode="Shift"
            selectionMode={SelectionMode.Partial}
            multiSelectionKeyCode="Shift"
            zoomOnDoubleClick={false}
            minZoom={0.1}
            maxZoom={3}
            fitView={cadrerAuDepart}
            fitViewOptions={{ padding: 0.2, maxZoom: 1.2 }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} />
            <Controls showInteractive={false} />
          </ReactFlow>
          {erreur && <div className="esq-erreur" role="alert">{erreur}</div>}
        </div>
        <Panneau schema={schema} selection={selection} commit={commit} signaler={signaler} />
      </div>
    </EditeurContexte.Provider>
  )
}
