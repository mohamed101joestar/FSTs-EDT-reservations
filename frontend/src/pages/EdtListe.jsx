import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Check, Plus, Search, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Button, Select, Table } from '../components/ui'
import EdtFormModal from '../components/edt/EdtFormModal'
import { formaterDate } from '../utils/dates'
import { normaliser } from '../utils/texte'

export default function EdtListe() {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'
  const navigate = useNavigate()
  const location = useLocation()

  const [edts, setEdts] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [recherche, setRecherche] = useState('')
  const [filiere, setFiliere] = useState('')
  const [annee, setAnnee] = useState('')
  const [semestre, setSemestre] = useState('')
  const [creation, setCreation] = useState(false)
  // Message envoyé par une autre page (ex. après la suppression d'un EDT)
  const [message, setMessage] = useState(location.state?.message ?? '')

  useEffect(() => {
    if (location.state?.message) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get('/edts')
      setEdts(data)
      setErreur('')
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de charger les emplois du temps.')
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
    const minuteur = setTimeout(() => setMessage(''), 5000)
    return () => clearTimeout(minuteur)
  }, [message])

  // Les listes des filtres viennent des EDT existants
  const filieres = useMemo(() => {
    const parId = new Map(edts.map((e) => [String(e.filiere_id), e.nom_filiere]))
    return [...parId.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  }, [edts])
  const annees = useMemo(() => [...new Set(edts.map((e) => e.annee_universitaire))].sort().reverse(), [edts])
  const semestres = useMemo(() => [...new Set(edts.map((e) => e.semestre))].sort(), [edts])

  const terme = normaliser(recherche.trim())
  const filtres = useMemo(
    () =>
      edts
        .filter(
          (e) =>
            (!terme || normaliser(`${e.titre} ${e.nom_filiere}`).includes(terme)) &&
            (!filiere || String(e.filiere_id) === filiere) &&
            (!annee || e.annee_universitaire === annee) &&
            (!semestre || e.semestre === semestre)
        )
        // Les plus récents d'abord
        .sort((a, b) => b.date_debut.localeCompare(a.date_debut) || a.titre.localeCompare(b.titre, 'fr')),
    [edts, terme, filiere, annee, semestre]
  )

  const apresCreation = (texte) => {
    setCreation(false)
    setMessage(texte)
    charger()
  }

  const colonnes = [
    { cle: 'titre', titre: 'Titre', rendu: (e) => <span className="font-medium text-slate-900">{e.titre}</span> },
    { cle: 'nom_filiere', titre: 'Filière' },
    { cle: 'annee_universitaire', titre: 'Année' },
    { cle: 'semestre', titre: 'Semestre' },
    {
      cle: 'periode',
      titre: 'Période',
      rendu: (e) => `${formaterDate(e.date_debut)} – ${formaterDate(e.date_fin)}`,
    },
  ]

  return (
    <div className="space-y-5">
      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {estAdmin && (
          <Button icon={Plus} onClick={() => setCreation(true)}>
            Nouvel EDT
          </Button>
        )}

        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher…"
            aria-label="Rechercher un emploi du temps"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par filière"
          className="w-full sm:w-52"
          value={filiere}
          onChange={(e) => setFiliere(e.target.value)}
        >
          <option value="">Toutes les filières</option>
          {filieres.map(([id, nom]) => (
            <option key={id} value={id}>
              {nom}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par année"
          className="w-full sm:w-40"
          value={annee}
          onChange={(e) => setAnnee(e.target.value)}
        >
          <option value="">Toutes les années</option>
          {annees.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrer par semestre"
          className="w-full sm:w-44"
          value={semestre}
          onChange={(e) => setSemestre(e.target.value)}
        >
          <option value="">Tous les semestres</option>
          {semestres.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">{filtres.length} EDT</p>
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
        <p className="py-10 text-center text-slate-500">Chargement…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtres}
          onLigneClick={(e) => navigate(`/edt/${e.id}`)}
          vide={edts.length === 0 ? 'Aucun emploi du temps enregistré.' : 'Aucun EDT pour ces critères.'}
        />
      )}

      {creation && (
        <EdtFormModal edt={null} onFermer={() => setCreation(false)} onTermine={apresCreation} />
      )}
    </div>
  )
}