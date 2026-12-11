import { useEffect, useState } from 'react'
import {
  ajouterChamp, COULEURS, modifierLien, modifierNoeud, renommerChamp, supprimerChamp, TYPES_CHAMP, validerSchema,
  type Champ, type Lien, type Nature, type Noeud, type Schema, type TypeChamp,
} from '../format'
import type { Cle } from '../i18n'
import { langueCourante, useT } from '../i18n/react'

interface Props {
  schema: Schema
  selection: string[]
  commit: (s: Schema) => void
  signaler: (message: string) => void
}

/** Saisie validée à la sortie du champ (ou à Entrée pour une ligne simple), pour ne pas créer une étape d'annulation par lettre. */
function Saisie({ valeur, onValider, multiligne, placeholder }: { valeur: string; onValider: (v: string) => void; multiligne?: boolean; placeholder?: string }) {
  const [v, setV] = useState(valeur)
  useEffect(() => setV(valeur), [valeur])
  const valider = () => { if (v !== valeur) onValider(v) }
  return multiligne ? (
    <textarea value={v} placeholder={placeholder} rows={3} onChange={(e) => setV(e.target.value)} onBlur={valider} />
  ) : (
    <input value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} onBlur={valider}
      onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
  )
}

const nomType = (type: string) => `type.${type}` as Cle

export function Panneau({ schema, selection, commit, signaler }: Props) {
  const t = useT()
  const appliquer = (s: Schema) => {
    const r = validerSchema(s, langueCourante())
    if (r.ok) commit(s)
    else signaler(r.erreurs[0])
  }

  if (selection.length === 0) {
    return (
      <aside className="esq-panneau">
        <h3>{t('aide.titre')}</h3>
        <ul className="esq-aide">
          <li>{t('aide.outil')}</li>
          <li>{t('aide.relier')}</li>
          <li>{t('aide.doubleClic')}</li>
          <li>{t('aide.vue')}</li>
          <li>{t('aide.carte')}</li>
          <li>{t('aide.raccourcis')}</li>
        </ul>
      </aside>
    )
  }
  if (selection.length > 1) {
    return <aside className="esq-panneau"><h3>{t('panneau.selection', { n: selection.length })}</h3></aside>
  }

  const id = selection[0]
  const noeud = schema.noeuds.find((n) => n.id === id)
  const lien = schema.liens.find((l) => l.id === id)
  if (noeud) return <PanneauNoeud n={noeud} schema={schema} appliquer={appliquer} />
  if (lien) return <PanneauLien l={lien} schema={schema} appliquer={appliquer} />
  return <aside className="esq-panneau" />
}

function PanneauNoeud({ n, schema, appliquer }: { n: Noeud; schema: Schema; appliquer: (s: Schema) => void }) {
  const modif = (m: Partial<Noeud>) => appliquer(modifierNoeud(schema, n.id, m))
  const typesFlux = ['debut', 'fin', 'etape', 'decision']
  const t = useT()
  return (
    <aside className="esq-panneau">
      <h3>{t(nomType(n.type))}</h3>
      {typesFlux.includes(n.type) && (
        <label>{t('panneau.type')}
          <select value={n.type} onChange={(e) => modif({ type: e.target.value as Noeud['type'] })}>
            {typesFlux.map((x) => <option key={x} value={x}>{t(nomType(x))}</option>)}
          </select>
        </label>
      )}
      <label>{t('panneau.texte')}<Saisie multiligne={n.type !== 'groupe' && n.type !== 'entite'} valeur={n.texte} onValider={(v) => modif({ texte: v })} /></label>
      {n.type !== 'groupe' && (
        <>
          {!['note', 'entite', 'idee', 'branche'].includes(n.type) && (
            <label>{t('panneau.acteur')}<Saisie valeur={n.acteur ?? ''} placeholder={t('panneau.acteurAide')} onValider={(v) => modif({ acteur: v.trim() || undefined })} /></label>
          )}
          <label>{t('panneau.hypothese')}
            <select value={n.statut ?? ''} onChange={(e) => modif({ statut: (e.target.value || undefined) as Noeud['statut'] })}>
              <option value="">{t('panneau.aucunStatut')}</option>
              <option value="a-valider">{t('statut.a-valider')}</option>
              <option value="validee">{t('statut.validee')}</option>
              <option value="rejetee">{t('statut.rejetee')}</option>
            </select>
          </label>
          <label>{t('panneau.commentaire')}<Saisie multiligne valeur={n.commentaire ?? ''} onValider={(v) => modif({ commentaire: v.trim() || undefined })} /></label>
        </>
      )}
      <div className="esq-libelle">{t('panneau.couleur')}</div>
      <div className="esq-couleurs">
        {COULEURS.map((c) => (
          <button key={c} title={t(`couleur.${c}` as Cle)} className={`esq-pastille-couleur couleur-${c} ${n.couleur === c ? 'actif' : ''}`} onClick={() => modif({ couleur: c })} />
        ))}
      </div>
      {n.type === 'entite' && <ChampsEntite n={n} schema={schema} appliquer={appliquer} />}
    </aside>
  )
}

function ChampsEntite({ n, schema, appliquer }: { n: Noeud; schema: Schema; appliquer: (s: Schema) => void }) {
  const [nouveau, setNouveau] = useState('')
  const t = useT()
  const champs = n.champs ?? []
  const remplacer = (i: number, c: Champ) => appliquer(modifierNoeud(schema, n.id, { champs: champs.map((x, j) => (j === i ? c : x)) }))
  const deplacer = (i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= champs.length) return
    const copie = [...champs]
    ;[copie[i], copie[j]] = [copie[j], copie[i]]
    appliquer(modifierNoeud(schema, n.id, { champs: copie }))
  }
  const ajouter = () => {
    const nom = nouveau.trim()
    if (!nom) return
    appliquer(ajouterChamp(schema, n.id, { nom }))
    setNouveau('')
  }
  return (
    <>
      <div className="esq-libelle">{t('panneau.affichage')}</div>
      <div className="esq-bascule">
        <button className={n.affichage !== 'detail' ? 'actif' : ''} onClick={() => appliquer(modifierNoeud(schema, n.id, { affichage: 'cylindre', taille: undefined }))}>{t('panneau.cylindre')}</button>
        <button className={n.affichage === 'detail' ? 'actif' : ''} onClick={() => appliquer(modifierNoeud(schema, n.id, { affichage: 'detail', taille: undefined }))}>{t('panneau.detail')}</button>
      </div>
      <div className="esq-libelle">{t('panneau.champs')}</div>
      <div className="esq-champs">
        {champs.map((c, i) => (
          <div key={c.nom} className="esq-ligne-champ">
            <Saisie valeur={c.nom} onValider={(v) => appliquer(renommerChamp(schema, n.id, c.nom, v))} />
            <select value={c.type ?? ''} onChange={(e) => remplacer(i, { ...c, type: (e.target.value || undefined) as TypeChamp | undefined })}>
              <option value="">{t('panneau.typeVide')}</option>
              {TYPES_CHAMP.map((x) => <option key={x} value={x}>{t(`typeChamp.${x}` as Cle)}</option>)}
            </select>
            <div className="esq-actions-champ">
              <button title={t('panneau.monter')} onClick={() => deplacer(i, -1)}>↑</button>
              <button title={t('panneau.descendre')} onClick={() => deplacer(i, 1)}>↓</button>
              <button title={t('liste.supprimer')} onClick={() => appliquer(supprimerChamp(schema, n.id, c.nom))}>✕</button>
            </div>
            <Saisie valeur={c.description ?? ''} placeholder={t('panneau.description')} onValider={(v) => remplacer(i, { ...c, description: v.trim() || undefined })} />
          </div>
        ))}
      </div>
      <div className="esq-ajout-champ">
        <input value={nouveau} placeholder={t('panneau.nouveauChamp')} onChange={(e) => setNouveau(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ajouter() }} />
        <button onClick={ajouter}>{t('panneau.ajouter')}</button>
      </div>
    </>
  )
}

function PanneauLien({ l, schema, appliquer }: { l: Lien; schema: Schema; appliquer: (s: Schema) => void }) {
  const de = schema.noeuds.find((n) => n.id === l.de)!
  const vers = schema.noeuds.find((n) => n.id === l.vers)!
  const nature = l.nature ?? 'flux'
  const t = useT()
  const modif = (m: Partial<Lien>) => appliquer(modifierLien(schema, l.id, m))
  if (nature === 'branche') {
    return (
      <aside className="esq-panneau">
        <h3>{t('panneau.lienCarte')}</h3>
        <p className="esq-sous-titre">{de.texte || t(nomType(de.type))} → {vers.texte || t(nomType(vers.type))}</p>
        <p className="esq-sous-titre">{t('panneau.couleurCarte')}</p>
      </aside>
    )
  }

  const changerNature = (n: Nature) => {
    if (n === 'flux') modif({ nature: undefined, cardinalite: undefined, sens: undefined, champs: undefined })
    else if (n === 'relation') modif({ nature: 'relation', cardinalite: l.cardinalite ?? '1-N', sens: undefined, champs: undefined })
    else modif({ nature: 'donnees', sens: de.type === 'entite' ? 'lecture' : 'ecriture', cardinalite: undefined })
  }
  // Changer le sens d'un lien de données revient à l'inverser.
  const changerSens = (s: 'lecture' | 'ecriture') => {
    if (s === l.sens) return
    modif({ sens: s, de: l.vers, vers: l.de, cote_de: l.cote_vers, cote_vers: l.cote_de })
  }
  const entite = l.sens === 'ecriture' ? vers : de
  const champsEntite = entite?.champs ?? []
  const coches = new Set(l.champs ?? [])
  const basculerChamp = (nom: string) => {
    const s = new Set(coches)
    if (s.has(nom)) s.delete(nom)
    else s.add(nom)
    const liste = champsEntite.map((c) => c.nom).filter((c) => s.has(c))
    modif({ champs: liste.length ? liste : undefined })
  }

  return (
    <aside className="esq-panneau">
      <h3>{t('panneau.lien')}</h3>
      <p className="esq-sous-titre">{de.texte || t(nomType(de.type))} → {vers.texte || t(nomType(vers.type))}</p>
      <label>{t('panneau.nature')}
        <select value={nature} onChange={(e) => changerNature(e.target.value as Nature)}>
          <option value="flux">{t('panneau.natureFlux')}</option>
          <option value="relation">{t('panneau.natureRelation')}</option>
          <option value="donnees">{t('panneau.natureDonnees')}</option>
        </select>
      </label>
      <label>{t('panneau.texte')}<Saisie valeur={l.texte ?? ''} placeholder={nature === 'flux' ? t('panneau.ouiNon') : ''} onValider={(v) => modif({ texte: v.trim() || undefined })} /></label>
      {nature === 'relation' && (
        <label>{t('panneau.cardinalite')}
          <select value={l.cardinalite} onChange={(e) => modif({ cardinalite: e.target.value as Lien['cardinalite'] })}>
            <option value="1-1">{t('panneau.c11')}</option>
            <option value="1-N">{t('panneau.c1N')}</option>
            <option value="N-N">{t('panneau.cNN')}</option>
          </select>
        </label>
      )}
      {nature === 'donnees' && (
        <>
          <label>{t('panneau.sens')}
            <select value={l.sens} onChange={(e) => changerSens(e.target.value as 'lecture' | 'ecriture')}>
              <option value="lecture">{t('panneau.lecture')}</option>
              <option value="ecriture">{t('panneau.ecriture')}</option>
            </select>
          </label>
          <div className="esq-libelle">{t('panneau.champsConcernes')} {coches.size === 0 && <em>({t('panneau.tous')})</em>}</div>
          <div className="esq-cases">
            {champsEntite.map((c) => (
              <label key={c.nom} className="esq-case">
                <input type="checkbox" checked={coches.has(c.nom)} onChange={() => basculerChamp(c.nom)} /> {c.nom}
              </label>
            ))}
            {champsEntite.length === 0 && <em>{t('panneau.entiteSansChamp')}</em>}
          </div>
        </>
      )}
    </aside>
  )
}
