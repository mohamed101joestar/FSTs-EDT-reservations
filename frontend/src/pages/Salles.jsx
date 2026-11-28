import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Plus, Search, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, Select, Table } from '../components/ui'
import SalleFormModal from '../components/salles/SalleFormModal'
import { etatsSalle, infosEtat, libelleType, typesSalle } from '../config/salles'
import { normaliser } from '../utils/texte'

function Equipements({ liste }) {
  if (liste.length === 0) return <span className="text-slate-400">—</span>
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {liste.slice(0, 3).map((nom) => (
        <Badge key={nom}>{nom}</Badge>
      ))}
      {liste.length > 3 && <span className="text-xs text-slate-500">+{liste.length - 3}</span>}
    </div>
  )
}

export default function Salles() {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  // La recherche par nom vit dans l'URL (?q=...), ce qui permet à la recherche globale de pré-filtrer
  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const changerRecherche = (valeur) => setParams(valeur ? { q: valeur } : {}, { replace: true })

  const [salles, setSalles] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [type, setType] = useState('')
  const [etat, setEtat] = useState('')
  const [equipement, setEquipement] = useState('')
  const [selection, setSelection] = useState(null) // null | 'nouvelle' | une salle
  const [message, setMessage] = useState(null) // { texte, niveau }

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get('/salles')
      setSalles(data)
      setErreur('')
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de charger les salles.')
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    charger()
  }, [charger])

  // Le message de confirmation disparaît tout seul
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), 5000)
    return () => clearTimeout(minuteur)
  }, [message])

  const equipementsDisponibles = useMemo(
    () => [...new Set(salles.flatMap((s) => s.equipements))].sort((a, b) => a.localeCompare(b, 'fr')),
    [salles]
  )

  const terme = normaliser(recherche.trim())
  const filtrees = useMemo(
    () =>
      salles.filter(
        (s) =>
          (!terme || normaliser(s.nom_salle).includes(terme)) &&
          (!type || s.type_salle === type) &&
          (!etat || s.etat === etat) &&
          (!equipement || s.equipements.includes(equipement))
      ),
    [salles, terme, type, etat, equipement]
  )

  const apresEnregistrement = (texte, niveau = 'succes') => {
    setSelection(null)
    setMessage({ texte, niveau })
    charger()
  }

  const colonnes = [
    {
      cle: 'nom_salle',
      titre: 'Nom',
      rendu: (s) => <span className="font-medium text-slate-900">{s.nom_salle}</span>,
    },
    { cle: 'type_salle', titre: 'Type', rendu: (s) => libelleType(s.type_salle) },
    { cle: 'capacite', titre: 'Capacité', rendu: (s) => `${s.capacite} places` },
    {
      cle: 'etat',
      titre: 'État',
      rendu: (s) => {
        const infos = infosEtat(s.etat)
        return <Badge variant={infos.variant}>{infos.libelle}</Badge>
      },
    },
    { cle: 'equipements', titre: 'Équipements', rendu: (s) => <Equipements liste={s.equipements} /> },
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
        {estAdmin && (
          <Button icon={Plus} onClick={() => setSelection('nouvelle')}>
            Nouvelle salle
          </Button>
        )}

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => changerRecherche(e.target.value)}
            placeholder="Rechercher une salle…"
            aria-label="Rechercher une salle par nom"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par type"
          className="w-full sm:w-44"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Tous les types</option>
          {typesSalle.map((t) => (
            <option key={t.valeur} value={t.valeur}>
              {t.libelle}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par état"
          className="w-full sm:w-44"
          value={etat}
          onChange={(e) => setEtat(e.target.value)}
        >
          <option value="">Tous les états</option>
          {etatsSalle.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par équipement"
          className="w-full sm:w-52"
          value={equipement}
          onChange={(e) => setEquipement(e.target.value)}
        >
          <option value="">Tous les équipements</option>
          {equipementsDisponibles.map((nom) => (
            <option key={nom} value={nom}>
              {nom}
            </option>
          ))}
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">
          {filtrees.length} salle{filtrees.length > 1 ? 's' : ''}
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
        <p className="py-10 text-center text-slate-500">Chargement des salles…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtrees}
          onLigneClick={(s) => setSelection(s)}
          vide={
            salles.length === 0
              ? 'Aucune salle enregistrée.'
              : 'Aucune salle ne correspond à ces filtres.'
          }
        />
      )}

      {selection && (
        <SalleFormModal
          salle={selection === 'nouvelle' ? null : selection}
          lectureSeule={!estAdmin}
          onFermer={() => setSelection(null)}
          onTermine={apresEnregistrement}
        />
      )}
    </div>
  )
}