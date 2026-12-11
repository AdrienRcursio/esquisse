import type { Langue } from '../i18n'
import { useLangue, useT } from '../i18n/react'
import { ChoixLangue } from './ChoixLangue'
import type { EntreeFichier } from './dossier'
import type { EntreeIndex } from './stockage'

interface DossierProps {
  possible: boolean
  etat: 'aucun' | 'a-reconnecter' | 'pret'
  nom?: string
  entrees: EntreeFichier[]
  choisir: () => void
  reconnecter: () => void
  ouvrir: (nom: string) => void
  supprimer: (nom: string) => void
  verser: (ids: string[]) => void
}

interface Props {
  entrees: EntreeIndex[]
  ouvrir: (id: string) => void
  supprimer: (id: string) => void
  nouveau: () => void
  ouvrirFichier: () => void
  importerTexte: () => void
  dossier: DossierProps
}

const date = (iso: string, langue: Langue) => new Date(iso).toLocaleString(langue === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })

export function ListeSchemas({ entrees, ouvrir, supprimer, nouveau, ouvrirFichier, importerTexte, dossier }: Props) {
  const pret = dossier.etat === 'pret'
  const [langue] = useLangue()
  const t = useT()
  return (
    <main className="app-liste">
      <header>
        <div className="app-liste-titre"><h1>Esquisse</h1><ChoixLangue /></div>
        <p>{t('liste.accroche')}</p>
        <div className="app-actions">
          <button className="principal" onClick={nouveau}>{t('liste.nouveau')}</button>
          <button onClick={ouvrirFichier}>{t('liste.ouvrirFichier')}</button>
          <button onClick={importerTexte}>{t('barre.collerJson')}</button>
        </div>
      </header>

      <section className="app-section">
        <div className="app-section-tete">
          <h2>{pret ? t('liste.dossierNomme', { nom: dossier.nom ?? '' }) : t('liste.dossier')}</h2>
          {dossier.possible && (pret
            ? <button onClick={dossier.choisir}>{t('liste.changerDossier')}</button>
            : dossier.etat === 'a-reconnecter'
              ? <button className="principal" onClick={dossier.reconnecter}>{t('liste.reconnecterNomme', { nom: dossier.nom ?? '' })}</button>
              : <button className="principal" onClick={dossier.choisir}>{t('liste.choisirDossier')}</button>)}
        </div>
        {!dossier.possible && <p className="app-vide">{t('liste.navigateurSansDossier')}</p>}
        {dossier.possible && dossier.etat === 'aucun' && (
          <p className="app-vide">{t('liste.choisirExplication')}</p>
        )}
        {dossier.etat === 'a-reconnecter' && <p className="app-vide">{t('liste.confirmerAcces')}</p>}
        {pret && (dossier.entrees.length === 0 ? (
          <p className="app-vide">{t('liste.dossierVide')}</p>
        ) : (
          <ul>
            {dossier.entrees.map((e) => (
              <li key={e.fichier}>
                <button className="app-entree" onClick={() => dossier.ouvrir(e.fichier)} disabled={!!e.erreur}>
                  <strong>{e.titre || t('app.sansTitre')}</strong>
                  <span>{e.erreur ? t('liste.illisible', { erreur: e.erreur }) : `${t('liste.modifieLe', { date: date(e.maj, langue) })} · ${e.fichier}`}</span>
                </button>
                <button className="app-supprimer" title={t('liste.supprimer')}
                  onClick={() => { if (confirm(t('liste.confirmerSupprimerFichier', { nom: e.fichier }))) dossier.supprimer(e.fichier) }}>
                  {t('liste.supprimer')}
                </button>
              </li>
            ))}
          </ul>
        ))}
      </section>

      {(entrees.length > 0 || !pret) && (
        <section className="app-section">
          <div className="app-section-tete">
            <h2>{t('liste.navigateurSeul')}</h2>
            {pret && entrees.length > 0 && (
              <button onClick={() => dossier.verser(entrees.map((e) => e.id))}>{t('liste.toutVerser')}</button>
            )}
          </div>
          {entrees.length === 0 ? (
            <p className="app-vide">{t('liste.aucun')}</p>
          ) : (
            <ul>
              {entrees.map((e) => (
                <li key={e.id}>
                  <button className="app-entree" onClick={() => ouvrir(e.id)}>
                    <strong>{e.titre || t('app.sansTitre')}</strong>
                    <span>{t('liste.modifieLe', { date: date(e.maj, langue) })}{e.fichier ? ` · ${e.fichier}` : ''}</span>
                  </button>
                  {pret && <button onClick={() => dossier.verser([e.id])}>{t('liste.verser')}</button>}
                  <button className="app-supprimer" title={t('liste.supprimer')}
                    onClick={() => { if (confirm(t('liste.confirmerSupprimerNavigateur', { titre: e.titre || t('app.sansTitre') }))) supprimer(e.id) }}>
                    {t('liste.supprimer')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  )
}
