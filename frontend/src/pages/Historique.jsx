import { useEffect, useState } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { Button, Input, Select, Table } from '../components/ui'
import HistoriqueDetailModal from '../components/historique/HistoriqueDetailModal'
import { dateHeure, entitesHistorique, libelleAction, libelleEntite } from '../config/historique'

const PAR_PAGE = 50

export default function Historique() {
  const [entite, setEntite] = useState('')
  const [personne, setPersonne] = useState('')
  const [depuis, setDepuis] = useState('')
  const [jusqua, setJusqua] = useState('')
  const [page, setPage] = useState(0)

  const [utilisateurs, setUtilisateurs] = useState([])
  const [donnees, setDonnees] = useState({ total: 0, resultats: [] })
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [selection, setSelection] = useState(null)

  // La liste des personnes pour le filtre
  useEffect(() => {
    let annule = false
    api
      .get('/utilisateurs', { params: { limit: 200 } })
      .then(({ data }) => {
        if (!annule) setUtilisateurs(data.resultats)
      })
      .catch(() => {})
    return () => {
      annule = true
    }
  }, [])

  useEffect(() => {
    let annule = false
    const requete = { limit: PAR_PAGE, offset: page * PAR_PAGE }
    if (entite) requete.entite = entite
    if (personne) requete.utilisateur_id = personne
    if (depuis) requete.depuis = depuis
    if (jusqua) requete.jusqua = jusqua

    api
      .get('/historique', { params: requete })
      .then(({ data }) => {
        if (annule) return
        setDonnees(data)
        setErreur('')
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || "Impossible de charger l'historique.")
      })
      .finally(() => {
        if (!annule) setChargement(false)
      })
    return () => {
      annule = true
    }
  }, [entite, personne, depuis, jusqua, page])

  // Changer un filtre ramène à la première page
  const filtre = (setter) => (valeur) => {
    setter(valeur)
    setPage(0)
  }

  const filtresActifs = Boolean(entite || personne || depuis || jusqua)
  const reinitialiser = () => {
    setEntite('')
    setPersonne('')
    setDepuis('')
    setJusqua('')
    setPage(0)
  }

  const colonnes = [
    { cle: 'date_action', titre: 'Date', rendu: (l) => <span className="whitespace-nowrap">{dateHeure(l.date_action)}</span> },
    {
      cle: 'personne',
      titre: 'Personne',
      rendu: (l) => (
        <span className="font-medium text-slate-900">
          {l.utilisateur_prenom} {l.utilisateur_nom}
        </span>
      ),
    },
    { cle: 'action', titre: 'Action', rendu: (l) => libelleAction(l.action, l.entite_concernee) },
    {
      cle: 'element',
      titre: 'Élément',
      rendu: (l) => (
        <span className="text-slate-500">
          {libelleEntite(l.entite_concernee)} n° {l.id_entite}
        </span>
      ),
    },
  ]

  const { total, resultats } = donnees
  const debut = total === 0 ? 0 : page * PAR_PAGE + 1
  const fin = Math.min((page + 1) * PAR_PAGE, total)
  const derniere = page + 1 >= Math.ceil(total / PAR_PAGE)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Filtrer par type d'élément"
          className="w-full sm:w-52"
          value={entite}
          onChange={(e) => filtre(setEntite)(e.target.value)}
        >
          <option value="">Tous les éléments</option>
          {entitesHistorique.map((e) => (
            <option key={e.valeur} value={e.valeur}>
              {e.libelle}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par personne"
          className="w-full sm:w-56"
          value={personne}
          onChange={(e) => filtre(setPersonne)(e.target.value)}
        >
          <option value="">Toutes les personnes</option>
          {utilisateurs.map((u) => (
            <option key={u.id} value={u.id}>
              {u.prenom} {u.nom}
            </option>
          ))}
        </Select>

        <label className="flex items-center gap-2 text-sm text-slate-600">
          Du
          <Input type="date" value={depuis} max={jusqua || undefined} onChange={(e) => filtre(setDepuis)(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-600">
          au
          <Input type="date" value={jusqua} min={depuis || undefined} onChange={(e) => filtre(setJusqua)(e.target.value)} />
        </label>

        {filtresActifs && (
          <Button variant="ghost" size="sm" icon={RotateCcw} onClick={reinitialiser}>
            Réinitialiser
          </Button>
        )}

        <p className="text-sm text-slate-500 sm:ml-auto">
          {total} ligne{total > 1 ? 's' : ''}
        </p>
      </div>

      {erreur ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{erreur}</span>
        </div>
      ) : chargement ? (
        <p className="py-10 text-center text-slate-500">Chargement de l'historique…</p>
      ) : (
        <>
          <Table
            colonnes={colonnes}
            donnees={resultats}
            onLigneClick={(l) => setSelection(l)}
            vide="Aucune action ne correspond à ces critères."
          />
          {total > PAR_PAGE && (
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>
                {debut}–{fin} sur {total}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Précédent
                </Button>
                <Button variant="secondary" size="sm" disabled={derniere} onClick={() => setPage(page + 1)}>
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {selection && <HistoriqueDetailModal ligne={selection} onFermer={() => setSelection(null)} />}
    </div>
  )
}