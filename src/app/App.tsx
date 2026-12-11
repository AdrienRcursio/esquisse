import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EditeurSchema } from '../editeur'
import {
  exporterSchema, genererId, importerEntites, importerSchema, nouveauSchema, texteClaude, type Schema,
} from '../format'
import { BarreHaut } from './BarreHaut'
import { Dialogue } from './Dialogue'
import { exporterPNG } from './exports'
import { copierTexte, enregistrerFichier, nomDeFichier, ouvrirFichier, telechargerTexte } from './fichiers'
import { ListeSchemas } from './ListeSchemas'
import {
  choisirDossier, dossierPossible, ecrireFichier, listerDossier, lireFichier, memoriserDossier, nomLibre, permission,
  retrouverDossier, supprimerFichier, type Dossier, type EntreeFichier,
} from './dossier'
import { creerStockage } from './stockage'
import { estSingulier } from '../i18n'
import { langueCourante, tr, useLangue, useT } from '../i18n/react'
import './app.css'

type Theme = 'clair' | 'sombre'
type EtatDossier = 'aucun' | 'a-reconnecter' | 'pret'

// Un schéma du dossier a pour identifiant « dossier:<nom du fichier> ».
const PREFIXE = 'dossier:'
const estDuDossier = (id: string | null) => !!id && id.startsWith(PREFIXE)
const texteFichier = (s: Schema) => exporterSchema(s) + '\n'

function zoneNavigateur(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    return window.localStorage
  } catch {
    const ko = () => { throw new Error('indisponible') }
    return { getItem: ko, setItem: ko, removeItem: ko }
  }
}

function themeInitial(): Theme {
  try {
    const t = localStorage.getItem('esquisse:theme')
    if (t === 'clair' || t === 'sombre') return t
  } catch { /* stockage indisponible */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'sombre' : 'clair'
}

type DialogueOuvert =
  | { type: 'coller' }
  | { type: 'erreurs'; erreurs: string[] }
  | { type: 'conflit'; nom: string; schema: Schema; idExistant: string; poignee?: FileSystemFileHandle }
  | { type: 'entites' }
  | null

export function App() {
  // La langue ne sert qu'à l'affichage : elle ne relance ni chargement ni enregistrement.
  const [langue] = useLangue()
  const t = useT()
  const stockage = useMemo(() => creerStockage(zoneNavigateur()), [])
  const [theme, setTheme] = useState<Theme>(themeInitial)
  const [entrees, setEntrees] = useState(() => stockage.lister())
  const [docId, setDocId] = useState<string | null>(null)
  const [schema, setSchema] = useState<Schema | null>(null)
  const [stockageKo, setStockageKo] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [dialogue, setDialogue] = useState<DialogueOuvert>(null)
  const poignees = useRef(new Map<string, FileSystemFileHandle>())
  const [sale, setSale] = useState(false)
  const zoneEditeur = useRef<HTMLDivElement>(null)
  const docIdRef = useRef<string | null>(null)
  // Dernière modification pas encore écrite dans le navigateur.
  const enAttente = useRef<{ id: string; schema: Schema } | null>(null)

  // Dossier de schémas (dossier synchronisé), source de vérité quand il est choisi.
  const [dossier, setDossier] = useState<Dossier | null>(null)
  const [etatDossier, setEtatDossier] = useState<EtatDossier>('aucun')
  const [entreesDossier, setEntreesDossier] = useState<EntreeFichier[]>([])
  const dossierRef = useRef<Dossier | null>(null)
  dossierRef.current = etatDossier === 'pret' ? dossier : null
  // Dernier contenu connu du fichier ouvert (écrit ou relu), pour reconnaître une modification extérieure.
  const dernierTexte = useRef<string | null>(null)

  const ecrireEnAttente = useCallback(() => {
    const a = enAttente.current
    if (!a) return
    enAttente.current = null
    setStockageKo(!stockage.ecrire(a.id, a.schema).ok)
    const d = dossierRef.current
    if (d && estDuDossier(a.id)) {
      const texte = texteFichier(a.schema)
      dernierTexte.current = texte
      ecrireFichier(d, a.id.slice(PREFIXE.length), texte).catch(async (e) => {
        // Accès retiré par le navigateur : la modification reste dans le navigateur et sera écrite à la reconnexion.
        if (!(await accesPerdu(e))) setMessage(tr('app.ecritureImpossible', { erreur: e.message }))
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stockage])

  // Le navigateur peut retirer l'accès au dossier (onglet longtemps en arrière-plan, redémarrage) :
  // on passe alors en « à reconnecter » sans message d'erreur. Renvoie vrai si c'était le cas.
  const poigneeDossier = useRef<Dossier | null>(null)
  poigneeDossier.current = dossier
  const accesPerdu = async (e: unknown): Promise<boolean> => {
    const nom = (e as Error)?.name
    if (nom !== 'NotAllowedError' && nom !== 'SecurityError') return false
    const d = poigneeDossier.current
    if (d && (await permission(d).catch(() => 'denied')) !== 'granted') {
      dossierRef.current = null
      setEtatDossier('a-reconnecter')
    }
    return true
  }

  const rafraichirDossier = useCallback(async () => {
    const d = dossierRef.current
    if (!d || document.hidden) return
    try { setEntreesDossier(await listerDossier(d)) } catch (e) {
      if (!(await accesPerdu(e))) setMessage(tr('app.lectureImpossible', { erreur: (e as Error).message }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Après reconnexion : écrit dans le fichier ouvert ce qui a été modifié pendant la coupure (sauf si Claude l'a changé entre-temps). */
  const resynchroniser = async (d: Dossier) => {
    const id = docIdRef.current
    if (!id || !estDuDossier(id)) return
    const nom = id.slice(PREFIXE.length)
    const local = stockage.lire(id)
    const fichier = await lireFichier(d, nom).catch(() => null)
    if (!local || fichier === null) return
    if (fichier === dernierTexte.current) {
      const texte = texteFichier(local)
      if (texte !== fichier) { await ecrireFichier(d, nom, texte); dernierTexte.current = texte }
    }
    // Sinon le fichier a changé pendant la coupure : la relecture automatique l'affichera.
  }

  const utiliserDossier = useCallback(async (d: Dossier, demander: boolean) => {
    const etat = await permission(d, demander)
    setDossier(d)
    setEtatDossier(etat === 'granted' ? 'pret' : 'a-reconnecter')
    if (etat === 'granted') {
      dossierRef.current = d
      await memoriserDossier(d).catch(() => {})
      await resynchroniser(d).catch(() => {})
      await rafraichirDossier()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rafraichirDossier])

  // Au lancement : on retrouve le dossier choisi la dernière fois.
  useEffect(() => {
    retrouverDossier().then((d) => { if (d) utiliserDossier(d, false) })
    // Point d'entrée de test (développement uniquement) : utiliser un dossier sans la fenêtre de choix.
    if (import.meta.env.DEV) (window as any).__esquisseDossier = (d: Dossier) => utiliserDossier(d, false)
  }, [utiliserDossier])

  // Liste du dossier rafraîchie toutes les 3 s (un schéma créé par Claude y apparaît).
  useEffect(() => {
    if (etatDossier !== 'pret' || docId) return
    const t = setInterval(rafraichirDossier, 3000)
    return () => clearInterval(t)
  }, [etatDossier, docId, rafraichirDossier])

  // Fichier ouvert relu toutes les 1,5 s : une modification faite par Claude remplace l'affichage.
  useEffect(() => {
    const d = dossierRef.current
    if (!d || !docId || !estDuDossier(docId)) return
    const nom = docId.slice(PREFIXE.length)
    let absentSignale = false
    const t = setInterval(async () => {
      if (enAttente.current || document.hidden) return
      let texte: string
      try { texte = await lireFichier(d, nom) } catch (e) {
        if (await accesPerdu(e)) return
        if (!absentSignale) setMessage(tr('app.fichierDisparu', { nom }))
        absentSignale = true
        return
      }
      if (texte === dernierTexte.current || enAttente.current) return
      dernierTexte.current = texte
      const r = importerSchema(texte, langueCourante())
      if (!r.ok) { setMessage(tr('app.exterieurIllisible', { erreur: r.erreurs[0] })); return }
      setSchema(r.valeur)
      stockage.ecrire(docId, r.valeur)
      setMessage(tr('app.majExterieure'))
    }, 1500)
    return () => clearInterval(t)
  }, [docId, etatDossier, stockage])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('esquisse:theme', theme) } catch { /* rien */ }
  }, [theme])

  // Un message affiché dans l'ancienne langue disparaît au changement de langue.
  useEffect(() => setMessage(null), [langue])

  useEffect(() => {
    if (!message) return
    const t = setTimeout(() => setMessage(null), 3000)
    return () => clearTimeout(t)
  }, [message])

  // Enregistrement automatique 500 ms après chaque modification, et immédiatement quand la page est masquée ou fermée.
  useEffect(() => {
    if (!schema) return
    const t = setTimeout(ecrireEnAttente, 500)
    return () => clearTimeout(t)
  }, [schema, ecrireEnAttente])
  useEffect(() => {
    const masquee = () => { if (document.visibilityState === 'hidden') ecrireEnAttente() }
    window.addEventListener('pagehide', ecrireEnAttente)
    document.addEventListener('visibilitychange', masquee)
    return () => {
      window.removeEventListener('pagehide', ecrireEnAttente)
      document.removeEventListener('visibilitychange', masquee)
    }
  }, [ecrireEnAttente])

  // Alerte avant de quitter : schéma modifié depuis le dernier enregistrement sur disque,
  // s'il est lié à un fichier ou si le stockage du navigateur ne fonctionne pas.
  const risquePerte = !!docId && sale && (poignees.current.has(docId) || stockageKo)
  useEffect(() => {
    const avant = (e: BeforeUnloadEvent) => {
      ecrireEnAttente()
      if (risquePerte) { e.preventDefault(); e.returnValue = '' }
    }
    window.addEventListener('beforeunload', avant)
    return () => window.removeEventListener('beforeunload', avant)
  }, [risquePerte, ecrireEnAttente])

  const ouvrirDoc = useCallback((id: string, s: Schema) => {
    ecrireEnAttente()
    docIdRef.current = id
    setDocId(id)
    setSchema(s)
    setSale(false)
  }, [ecrireEnAttente])

  const retourListe = () => {
    ecrireEnAttente()
    if (stockageKo && sale && !confirm(tr('app.confirmerQuitter'))) return
    docIdRef.current = null
    setDocId(null)
    setSchema(null)
    setEntrees(stockage.lister())
    rafraichirDossier()
  }

  /** Crée un schéma dans le dossier (nom de fichier libre tiré du titre) et l'ouvre. */
  const creerDansDossier = async (s: Schema, d: Dossier) => {
    ecrireEnAttente() // le schéma précédent est écrit avant de changer de fichier
    const nom = await nomLibre(d, s.titre)
    const texte = texteFichier(s)
    await ecrireFichier(d, nom, texte)
    dernierTexte.current = texte
    ouvrirDoc(PREFIXE + nom, s)
  }

  /** Nouveau schéma : dans le dossier s'il est choisi, sinon dans le navigateur. */
  const creer = (s: Schema) => {
    const d = dossierRef.current
    if (d) creerDansDossier(s, d).catch((e) => setMessage(tr('app.creationImpossible', { erreur: e.message })))
    else creerDoc(s)
  }

  const ouvrirDuDossier = async (nom: string) => {
    const d = dossierRef.current
    if (!d) return
    ecrireEnAttente()
    try {
      const texte = await lireFichier(d, nom)
      const r = importerSchema(texte, langueCourante())
      if (!r.ok) { setDialogue({ type: 'erreurs', erreurs: r.erreurs }); return }
      dernierTexte.current = texte
      ouvrirDoc(PREFIXE + nom, r.valeur)
    } catch (e) {
      setMessage(tr('app.ouvertureImpossible', { erreur: (e as Error).message }))
    }
  }

  /** Verse un schéma du navigateur dans le dossier, puis retire la copie du navigateur. */
  const verser = async (ids: string[]) => {
    const d = dossierRef.current
    if (!d) return
    let n = 0
    for (const id of ids) {
      const s = stockage.lire(id)
      if (!s) continue
      try {
        await ecrireFichier(d, await nomLibre(d, s.titre), texteFichier(s))
        stockage.supprimer(id)
        n++
      } catch (e) {
        setMessage(tr('app.copieImpossible', { erreur: (e as Error).message }))
        break
      }
    }
    setEntrees(stockage.lister())
    await rafraichirDossier()
    if (n) setMessage(tr(n > 1 ? 'app.versesPluriel' : 'app.verseUn', { n }))
  }

  const creerDoc = (s: Schema, fichier?: string, poignee?: FileSystemFileHandle) => {
    const id = genererId('n').replace(/^n_/, 'doc_')
    const r = stockage.ecrire(id, s, fichier)
    setStockageKo(!r.ok)
    if (poignee) poignees.current.set(id, poignee)
    ouvrirDoc(id, s)
  }

  const nouveau = () => creer(nouveauSchema(tr('app.sansTitre')))

  const ouvrirDepuisListe = (id: string) => {
    const s = stockage.lire(id)
    if (s) ouvrirDoc(id, s)
    else setMessage(tr('app.illisible'))
  }

  const ouvrirUnFichier = async () => {
    try {
      const f = await ouvrirFichier()
      if (!f) return
      const r = importerSchema(f.texte, langueCourante())
      if (!r.ok) { setDialogue({ type: 'erreurs', erreurs: r.erreurs }); return }
      // Dossier choisi : un fichier du dossier s'ouvre tel quel, un autre y est copié.
      const d = dossierRef.current
      if (d) {
        const chemin = f.poignee ? await d.resolve(f.poignee) : null
        if (chemin && chemin.length === 1) await ouvrirDuDossier(chemin[0])
        else await creerDansDossier(r.valeur, d)
        return
      }
      const existant = stockage.trouverParFichier(f.nom)
      // Même nom ne veut pas dire même fichier : si le navigateur sait les comparer, on vérifie.
      const connu = existant ? poignees.current.get(existant) : undefined
      if (existant && connu && f.poignee && !(await connu.isSameEntry(f.poignee))) {
        creerDoc(r.valeur, f.nom, f.poignee)
        return
      }
      if (existant) {
        const actuel = stockage.lire(existant)
        if (actuel && exporterSchema(actuel) === exporterSchema(r.valeur)) {
          if (f.poignee) poignees.current.set(existant, f.poignee)
          ouvrirDoc(existant, actuel)
          return
        }
        setDialogue({ type: 'conflit', nom: f.nom, schema: r.valeur, idExistant: existant, poignee: f.poignee })
        return
      }
      creerDoc(r.valeur, f.nom, f.poignee)
    } catch (e) {
      setMessage(tr('app.ouvertureImpossible', { erreur: (e as Error).message }))
    }
  }

  const enregistrer = async () => {
    if (!docId || !schema) return
    try {
      const r = await enregistrerFichier(schema, poignees.current.get(docId))
      if (!r) return
      if (r.poignee) poignees.current.set(docId, r.poignee)
      stockage.ecrire(docId, schema, r.nom)
      setSale(false)
      setMessage(tr(r.poignee ? 'message.enregistre' : 'app.telecharge', { nom: r.nom }))
    } catch (e) {
      setMessage(tr('app.enregistrementImpossible', { erreur: (e as Error).message }))
    }
  }

  const modifier = useCallback((s: Schema) => {
    setSchema(s)
    setSale(true)
    if (docIdRef.current) enAttente.current = { id: docIdRef.current, schema: s }
  }, [])

  const importerColle = (texte: string) => {
    const r = importerSchema(texte, langueCourante())
    if (!r.ok) { setDialogue({ type: 'erreurs', erreurs: r.erreurs }); return }
    setDialogue(null)
    creer(r.valeur)
  }

  const fichierCourant = estDuDossier(docId)
    ? `${dossier?.name ?? t('app.dossier')} › ${docId!.slice(PREFIXE.length)}`
    : docId ? entrees.find((e) => e.id === docId)?.fichier ?? stockage.lister().find((e) => e.id === docId)?.fichier : undefined

  return (
    <div className="app">
      {stockageKo && (
        <div className="app-banniere">{t('app.stockageKo')}</div>
      )}
      {estDuDossier(docId) && etatDossier === 'a-reconnecter' && (
        <div className="app-banniere">
          {t('app.reconfirmer')}{' '}
          <button onClick={() => dossier && utiliserDossier(dossier, true)}>{t('app.reconnecter')}</button>
        </div>
      )}
      {docId && schema ? (
        <>
          <BarreHaut
            titre={schema.titre}
            changerTitre={(t) => modifier({ ...schema, titre: t })}
            retourListe={retourListe}
            nouveau={nouveau}
            ouvrir={ouvrirUnFichier}
            enregistrer={enregistrer}
            fichier={fichierCourant}
            sale={sale}
            exporterJSON={() => telechargerTexte(nomDeFichier(schema.titre), exporterSchema(schema), 'application/json')}
            copierTexteClaude={async () => setMessage((await copierTexte(texteClaude(schema, langue))) ? t('app.texteCopie') : t('app.copieTexteImpossible'))}
            telechargerTexteClaude={() => telechargerTexte(nomDeFichier(schema.titre).replace(/\.esquisse\.json$/, '.md'), texteClaude(schema, langue), 'text/markdown')}
            exporterPNG={() => exporterPNG(zoneEditeur.current!, schema, nomDeFichier(schema.titre).replace(/\.esquisse\.json$/, '.png')).catch((e) => setMessage(t('app.exportImpossible', { erreur: e.message })))}
            importerFichier={ouvrirUnFichier}
            importerTexte={() => setDialogue({ type: 'coller' })}
            importerEntites={() => setDialogue({ type: 'entites' })}
            theme={theme}
            basculerTheme={() => setTheme(theme === 'sombre' ? 'clair' : 'sombre')}
          />
          <div className="app-zone-editeur" ref={zoneEditeur}>
            <EditeurSchema key={docId} schema={schema} onChange={modifier} theme={theme} />
          </div>
        </>
      ) : (
        <ListeSchemas
          entrees={entrees.filter((e) => !estDuDossier(e.id))}
          ouvrir={ouvrirDepuisListe}
          supprimer={(id) => { stockage.supprimer(id); poignees.current.delete(id); setEntrees(stockage.lister()) }}
          nouveau={nouveau}
          ouvrirFichier={ouvrirUnFichier}
          importerTexte={() => setDialogue({ type: 'coller' })}
          dossier={{
            possible: dossierPossible(),
            etat: etatDossier,
            nom: dossier?.name,
            entrees: entreesDossier,
            choisir: async () => {
              try {
                const d = await choisirDossier()
                if (d) await utiliserDossier(d, true)
              } catch (e) { setMessage(t('app.choixImpossible', { erreur: (e as Error).message })) }
            },
            reconnecter: () => dossier && utiliserDossier(dossier, true),
            ouvrir: ouvrirDuDossier,
            supprimer: async (nom) => {
              const d = dossierRef.current
              if (!d) return
              await supprimerFichier(d, nom).catch((e) => setMessage(t('app.suppressionImpossible', { erreur: e.message })))
              stockage.supprimer(PREFIXE + nom)
              await rafraichirDossier()
            },
            verser,
          }}
        />
      )}

      {dialogue?.type === 'coller' && <DialogueColler onFermer={() => setDialogue(null)} onImporter={importerColle} />}
      {dialogue?.type === 'erreurs' && (
        <Dialogue titre={t('app.importRefuse')} onFermer={() => setDialogue(null)}>
          <p>{t('app.rienImporte')}</p>
          <ul className="app-erreurs">{dialogue.erreurs.map((e, i) => <li key={i}>{e}</li>)}</ul>
        </Dialogue>
      )}
      {dialogue?.type === 'conflit' && (
        <Dialogue titre={t('app.conflitTitre')} onFermer={() => setDialogue(null)}>
          <p>{t('app.conflitTexte', { nom: dialogue.nom })}</p>
          <div className="app-actions">
            <button className="principal" onClick={() => { creerDoc(dialogue.schema, dialogue.nom, dialogue.poignee); setDialogue(null) }}>{t('app.garderDeux')}</button>
            <button onClick={() => {
              if (!confirm(t('app.confirmerRemplacer'))) return
              ecrireEnAttente()
              stockage.ecrire(dialogue.idExistant, dialogue.schema, dialogue.nom)
              if (dialogue.poignee) poignees.current.set(dialogue.idExistant, dialogue.poignee)
              ouvrirDoc(dialogue.idExistant, dialogue.schema)
              setDialogue(null)
            }}>{t('app.remplacer')}</button>
          </div>
        </Dialogue>
      )}
      {dialogue?.type === 'entites' && schema && (
        <DialogueEntites
          sources={stockage.lister().filter((e) => e.id !== docId)}
          lire={(id) => stockage.lire(id)}
          onFermer={() => setDialogue(null)}
          onImporter={(source, ids) => { modifier(importerEntites(schema, source, ids)); setDialogue(null) }}
        />
      )}
      {message && <div className="app-message" role="status">{message}</div>}
    </div>
  )
}

function DialogueColler({ onFermer, onImporter }: { onFermer: () => void; onImporter: (t: string) => void }) {
  const [texte, setTexte] = useState('')
  const t = useT()
  return (
    <Dialogue titre={t('app.collerTitre')} onFermer={onFermer}>
      <p>{t('app.collerTexte')}</p>
      <textarea className="app-coller" value={texte} autoFocus onChange={(e) => setTexte(e.target.value)} />
      <div className="app-actions">
        <button className="principal" disabled={!texte.trim()} onClick={() => onImporter(texte)}>{t('app.importer')}</button>
      </div>
    </Dialogue>
  )
}

function DialogueEntites({ sources, lire, onFermer, onImporter }: {
  sources: { id: string; titre: string }[]
  lire: (id: string) => Schema | null
  onFermer: () => void
  onImporter: (source: Schema, ids: string[]) => void
}) {
  const [idSource, setIdSource] = useState<string>('')
  const [choisies, setChoisies] = useState<Set<string>>(new Set())
  const source = idSource ? lire(idSource) : null
  const entites = source?.noeuds.filter((n) => n.type === 'entite') ?? []
  const t = useT()
  const [langue] = useLangue()
  return (
    <Dialogue titre={t('app.entitesTitre')} onFermer={onFermer}>
      <label className="app-champ">{t('app.schemaSource')}
        <select value={idSource} onChange={(e) => {
          setIdSource(e.target.value)
          const s = e.target.value ? lire(e.target.value) : null
          setChoisies(new Set(s?.noeuds.filter((n) => n.type === 'entite').map((n) => n.id)))
        }}>
          <option value="">{t('app.choisir')}</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.titre || t('app.sansTitre')}</option>)}
        </select>
      </label>
      {source && (entites.length ? (
        <div className="app-cases">
          {entites.map((e) => (
            <label key={e.id}>
              <input type="checkbox" checked={choisies.has(e.id)} onChange={() => {
                const c = new Set(choisies)
                if (c.has(e.id)) c.delete(e.id)
                else c.add(e.id)
                setChoisies(c)
              }} /> {e.texte} <em>({t(estSingulier(langue, e.champs?.length ?? 0) ? 'app.unChamp' : 'app.nbChamps', { n: e.champs?.length ?? 0 })})</em>
            </label>
          ))}
        </div>
      ) : <p>{t('app.aucuneEntite')}</p>)}
      <p className="app-note">{t('app.entitesNote')}</p>
      <div className="app-actions">
        <button className="principal" disabled={!source || choisies.size === 0} onClick={() => onImporter(source!, [...choisies])}>{t('app.importer')}</button>
      </div>
    </Dialogue>
  )
}
