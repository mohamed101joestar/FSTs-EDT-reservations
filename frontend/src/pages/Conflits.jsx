import { useEffect, useMemo, useState } from 'react'
import { Check, Search, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { Badge, Select, Table } from '../components/ui'
import ConflitDetailModal from '../components/conflits/ConflitDetailModal'
import { etatsConflit, infosEtatConflit, libelleTypeConflit, prevenirConflits, typesConflit } from '../config/conflits'
import { dateHeure } from '../config/historique'
import { normaliser } from '../utils/texte'

export default function Conflits() {
  const [conflits, setConflits] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [recherche, setRecherche] = useState('')
  const [etat, setEtat] = useState('')
  const [type, setType] = useState('')
  const [rechargement, setRechargement] = useState(0)
  const [selection, setSelection] = useState(null)
  const [message, setMessage] = useState(null) // { texte, niveau }

  // Le backend renvoie déjà les conflits ouverts en premier
  useEffect(() => {
    let annule = false
    api
      .get('/conflits')
      .then(({ data }) => {
        if (annule) return
        setConflits(data)
        setErreur('')
        prevenirConflits()
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les conflits.')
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
  const filtres = useMemo(
    () =>
      conflits.filter(
        (c) =>
          (!etat || c.statut === etat) &&
          (!type || c.type_conflit === type) &&
          (!terme || normaliser(c.description).includes(terme))
      ),
    [conflits, etat, type, terme]
  )

  const ouverts = conflits.filter((c) => c.statut === 'ouvert').length

  // Après le traitement d'une demande, le backend a déjà recalculé les conflits
  const apresTraitement = (texte, niveau = 'succes') => {
    setSelection(null)
    setMessage({ texte, niveau })
    setRechargement((n) => n + 1)
  }

  const colonnes = [
    { cle: 'type', titre: 'Type', rendu: (c) => <Badge variant="info">{libelleTypeConflit(c.type_conflit)}</Badge> },
    { cle: 'description', titre: 'Description', rendu: (c) => <span className="text-slate-900">{c.description}</span> },
    {
      cle: 'demandes',
      titre: 'Demandes',
      rendu: (c) => c.reservations.length + c.demandes.length,
    },
    {
      cle: 'date_detection',
      titre: 'Détecté le',
      rendu: (c) => <span className="whitespace-nowrap">{dateHeure(c.date_detection)}</span>,
    },
    {
      cle: 'statut',
      titre: 'État',
      rendu: (c) => {
        const e = infosEtatConflit(c.statut)
        return <Badge variant={e.variant}>{e.libelle}</Badge>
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
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Salle, enseignant, groupe…"
            aria-label="Rechercher un conflit"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par état"
          className="w-full sm:w-44"
          value={etat}
          onChange={(e) => setEtat(e.target.value)}
        >
          <option value="">Tous les états</option>
          {etatsConflit.map((e) => (
            <option key={e.valeur} value={e.valeur}>
              {e.libelle}s
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par type"
          className="w-full sm:w-44"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Tous les types</option>
          {typesConflit.map((t) => (
            <option key={t.valeur} value={t.valeur}>
              {t.libelle}
            </option>
          ))}
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">
          {filtres.length} conflit{filtres.length > 1 ? 's' : ''}
          {ouverts > 0 && ` · ${ouverts} ouvert${ouverts > 1 ? 's' : ''}`}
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
        <p className="py-10 text-center text-slate-500">Chargement des conflits…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtres}
          onLigneClick={(c) => setSelection(c)}
          classeLigne={(c) => (c.statut === 'resolu' ? 'opacity-60' : '')}
          vide={conflits.length === 0 ? 'Aucun conflit pour le moment.' : 'Aucun conflit ne correspond à ces critères.'}
        />
      )}

      {selection && (
        <ConflitDetailModal conflit={selection} onFermer={() => setSelection(null)} onTermine={apresTraitement} />
      )}
    </div>
  )
}