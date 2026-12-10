import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Plus, Search, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, Select, Table } from '../components/ui'
import ReservationFormModal from '../components/reservations/ReservationFormModal'
import ReservationDetailModal from '../components/reservations/ReservationDetailModal'
import { infosStatut, ordreStatut, statutsReservation } from '../config/reservations'
import { heure, nomJour } from '../utils/calendrier'
import { formaterDate } from '../utils/dates'
import { normaliser } from '../utils/texte'

export default function Reservations() {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const changerRecherche = (valeur) => setParams(valeur ? { q: valeur } : {}, { replace: true })

  const [reservations, setReservations] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [statut, setStatut] = useState('')
  const [rechargement, setRechargement] = useState(0)
  const [creation, setCreation] = useState(false)
  const [selection, setSelection] = useState(null)
  const [message, setMessage] = useState(null) // { texte, niveau }

  useEffect(() => {
    let annule = false
    api
      .get('/reservations')
      .then(({ data }) => {
        if (annule) return
        setReservations(data)
        setErreur('')
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les réservations.')
      })
      .finally(() => {
        if (!annule) setChargement(false)
      })
    return () => {
      annule = true
    }
  }, [rechargement])

  // Le message de confirmation disparaît tout seul
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), 8000)
    return () => clearTimeout(minuteur)
  }, [message])

  const terme = normaliser(recherche.trim())
  const filtrees = useMemo(
    () =>
      reservations
        .filter(
          (r) =>
            (!statut || r.statut === statut) &&
            (!terme ||
              normaliser(
                `${r.enseignant_prenom} ${r.enseignant_nom} ${r.nom_salle} ${r.nom_groupe ?? ''} ${r.evenement}`
              ).includes(terme))
        )
        // Les demandes à traiter d'abord, puis les plus récentes
        .sort(
          (a, b) =>
            ordreStatut[a.statut] - ordreStatut[b.statut] || b.date_demande.localeCompare(a.date_demande)
        ),
    [reservations, statut, terme]
  )

  const enAttente = reservations.filter((r) => r.statut === 'en_attente').length

  const apresOperation = (texte, niveau = 'succes') => {
    setCreation(false)
    setSelection(null)
    setMessage({ texte, niveau })
    setRechargement((n) => n + 1)
    window.dispatchEvent(new Event('conflits-changed'))
  }

  const colonnes = [
    {
      cle: 'date_creneau',
      titre: 'Date',
      rendu: (r) => (
        <span className="font-medium text-slate-900">
          {nomJour(String(r.date_creneau).slice(0, 10))} {formaterDate(r.date_creneau)}
        </span>
      ),
    },
    { cle: 'horaire', titre: 'Horaire', rendu: (r) => `${heure(r.heure_debut)} – ${heure(r.heure_fin)}` },
    { cle: 'nom_salle', titre: 'Salle' },
    { cle: 'nom_groupe', titre: 'Groupe', rendu: (r) => r.nom_groupe ?? '—' },
    { cle: 'evenement', titre: 'Événement' },
    ...(estAdmin
      ? [{ cle: 'enseignant', titre: 'Enseignant', rendu: (r) => `${r.enseignant_prenom} ${r.enseignant_nom}` }]
      : []),
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (r) => {
        const s = infosStatut(r.statut)
        return <Badge variant={s.variant}>{s.libelle}</Badge>
      },
    },
  ]

  return (
    <div className="space-y-5">
      {message && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
            message.niveau === 'succes'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {message.niveau === 'succes' ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{message.texte}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button icon={Plus} onClick={() => setCreation(true)}>
          Nouvelle réservation
        </Button>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => changerRecherche(e.target.value)}
            placeholder={estAdmin ? 'Enseignant, salle, groupe…' : 'Salle, groupe, événement…'}
            aria-label="Rechercher une réservation"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par statut"
          className="w-full sm:w-48"
          value={statut}
          onChange={(e) => setStatut(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {statutsReservation.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">
          {filtrees.length} réservation{filtrees.length > 1 ? 's' : ''}
          {enAttente > 0 && ` · ${enAttente} en attente`}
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
        <p className="py-10 text-center text-slate-500">Chargement des réservations…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtrees}
          onLigneClick={(r) => setSelection(r)}
          classeLigne={(r) => (r.statut === 'rejetee' || r.statut === 'annulee' ? 'opacity-60' : '')}
          vide={
            reservations.length === 0
              ? 'Aucune réservation pour le moment.'
              : 'Aucune réservation ne correspond à ces critères.'
          }
        />
      )}

      {creation && <ReservationFormModal onFermer={() => setCreation(false)} onTermine={apresOperation} />}
      {selection && (
        <ReservationDetailModal
          reservation={selection}
          onFermer={() => setSelection(null)}
          onTermine={apresOperation}
        />
      )}
    </div>
  )
}