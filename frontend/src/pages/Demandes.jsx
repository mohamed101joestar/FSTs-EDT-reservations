import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Plus, Search, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, Select, Table } from '../components/ui'
import DemandeFormModal from '../components/demandes/DemandeFormModal'
import DemandeDetailModal from '../components/demandes/DemandeDetailModal'
import {
  concerne,
  infosStatutDemande,
  libelleType,
  ordreStatutDemande,
  resumeChangement,
  statutsDemande,
  typesDemande,
} from '../config/demandes'
import { normaliser } from '../utils/texte'

export default function Demandes() {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const changerRecherche = (valeur) => setParams(valeur ? { q: valeur } : {}, { replace: true })

  const [demandes, setDemandes] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [statut, setStatut] = useState('')
  const [type, setType] = useState('')
  const [rechargement, setRechargement] = useState(0)
  const [creation, setCreation] = useState(false)
  const [selection, setSelection] = useState(null)
  const [message, setMessage] = useState(null) // { texte, niveau }

  useEffect(() => {
    let annule = false
    api
      .get('/demandes-changement')
      .then(({ data }) => {
        if (annule) return
        setDemandes(data)
        setErreur('')
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les demandes.')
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
      demandes
        .filter(
          (d) =>
            (!statut || d.statut === statut) &&
            (!type || d.type_demande === type) &&
            (!terme ||
              normaliser(
                `${d.nom_module} ${d.enseignant_prenom} ${d.enseignant_nom} ${d.salle_actuelle} ${d.groupes.join(' ')}`
              ).includes(terme))
        )
        // Les demandes à traiter d'abord, puis les plus récentes
        .sort(
          (a, b) =>
            ordreStatutDemande[a.statut] - ordreStatutDemande[b.statut] ||
            b.date_demande.localeCompare(a.date_demande)
        ),
    [demandes, statut, type, terme]
  )

  const enAttente = demandes.filter((d) => d.statut === 'en_attente').length

  const apresOperation = (texte, niveau = 'succes') => {
    setCreation(false)
    setSelection(null)
    setMessage({ texte, niveau })
    setRechargement((n) => n + 1)
    window.dispatchEvent(new Event('conflits-changed'))
  }

  const colonnes = [
    { cle: 'type', titre: 'Type', rendu: (d) => <Badge variant="info">{libelleType(d.type_demande)}</Badge> },
    {
      cle: 'seance',
      titre: 'Séance',
      rendu: (d) => (
        <span>
          <span className="font-medium text-slate-900">{d.nom_module}</span>
          <span className="block text-xs text-slate-500">{d.groupes.join(', ')}</span>
        </span>
      ),
    },
    { cle: 'concerne', titre: 'Concerne', rendu: (d) => concerne(d) },
    { cle: 'changement', titre: 'Changement demandé', rendu: (d) => resumeChangement(d) },
    ...(estAdmin
      ? [{ cle: 'enseignant', titre: 'Enseignant', rendu: (d) => `${d.enseignant_prenom} ${d.enseignant_nom}` }]
      : []),
    {
      cle: 'statut',
      titre: 'Statut',
      rendu: (d) => {
        const s = infosStatutDemande(d.statut)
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
          Nouvelle demande
        </Button>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => changerRecherche(e.target.value)}
            placeholder={estAdmin ? 'Module, enseignant, salle…' : 'Module, groupe, salle…'}
            aria-label="Rechercher une demande"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par statut"
          className="w-full sm:w-44"
          value={statut}
          onChange={(e) => setStatut(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {statutsDemande.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par type"
          className="w-full sm:w-56"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Tous les types</option>
          {typesDemande.map((t) => (
            <option key={t.valeur} value={t.valeur}>
              {t.libelle}
            </option>
          ))}
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">
          {filtrees.length} demande{filtrees.length > 1 ? 's' : ''}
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
        <p className="py-10 text-center text-slate-500">Chargement des demandes…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtrees}
          onLigneClick={(d) => setSelection(d)}
          classeLigne={(d) => (d.statut === 'refusee' ? 'opacity-60' : '')}
          vide={demandes.length === 0 ? 'Aucune demande pour le moment.' : 'Aucune demande ne correspond à ces critères.'}
        />
      )}

      {creation && <DemandeFormModal onFermer={() => setCreation(false)} onTermine={apresOperation} />}
      {selection && (
        <DemandeDetailModal demande={selection} onFermer={() => setSelection(null)} onTermine={apresOperation} />
      )}
    </div>
  )
}