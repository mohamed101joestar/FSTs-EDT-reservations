import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Plus, Search, TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { Button, Select, Table } from '../ui'
import ReferentielFormModal from './ReferentielFormModal'
import { libelleOption, normaliser } from '../../utils/texte'

export default function ReferentielPage({ config }) {
  // La recherche vit dans l'URL (?q=...), ce qui permet à la recherche globale de pré-filtrer
  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const changerRecherche = (valeur) => setParams(valeur ? { q: valeur } : {}, { replace: true })

  const [elements, setElements] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [filtres, setFiltres] = useState({})
  const [optionsFiltres, setOptionsFiltres] = useState({})
  const [selection, setSelection] = useState(null) // null | 'nouveau' | un élément
  const [message, setMessage] = useState('')

  const charger = useCallback(async () => {
    try {
      const { data } = await api.get(config.url)
      setElements(data)
      setErreur('')
    } catch (err) {
      setErreur(err.response?.data?.message || `Impossible de charger les ${config.nomPluriel}.`)
    } finally {
      setChargement(false)
    }
  }, [config])

  useEffect(() => {
    charger()
  }, [charger])

  // Listes déroulantes des filtres (ex. filtrer les filières par niveau)
  useEffect(() => {
    let annule = false
    ;(config.filtres ?? []).filter((f) => f.source).forEach((f) => {
      api
        .get(f.source.url)
        .then(({ data }) => {
          if (!annule) setOptionsFiltres((o) => ({ ...o, [f.nom]: data }))
        })
        .catch(() => {})
    })
    return () => {
      annule = true
    }
  }, [config])

  // Le message de confirmation disparaît tout seul
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(''), 5000)
    return () => clearTimeout(minuteur)
  }, [message])

  const terme = normaliser(recherche.trim())
  const filtres_actifs = config.filtres ?? []
  const filtres_liste = useMemo(() => {
    const liste = elements.filter(
      (el) =>
        (!terme || config.recherche.some((champ) => normaliser(el[champ]).includes(terme))) &&
        filtres_actifs.every((f) => !filtres[f.nom] || String(el[f.champ]) === filtres[f.nom])
    )
    return config.tri ? [...liste].sort(config.tri) : liste
  }, [elements, terme, filtres, config, filtres_actifs])

  const apresEnregistrement = (texte) => {
    setSelection(null)
    setMessage(texte)
    charger()
  }

  const colonnes = config.colonnes.map((c, index) => ({
    cle: c.cle,
    titre: c.titre,
    rendu: (el) => (
      <span className={index === 0 ? 'font-medium text-slate-900' : ''}>
        {c.valeur ? c.valeur(el) : el[c.cle]}
      </span>
    ),
  }))

  const nombre = filtres_liste.length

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
        <Button icon={Plus} onClick={() => setSelection('nouveau')}>
          {config.libelleBouton}
        </Button>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => changerRecherche(e.target.value)}
            placeholder="Rechercher…"
            aria-label={`Rechercher parmi les ${config.nomPluriel}`}
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        {filtres_actifs.map((f) => (
          <Select
            key={f.nom}
            aria-label={f.placeholder}
            className="w-full sm:w-52"
            value={filtres[f.nom] ?? ''}
            onChange={(e) => setFiltres({ ...filtres, [f.nom]: e.target.value })}
          >
            <option value="">{f.placeholder}</option>
            {f.options
              ? f.options.map((o) => (
                  <option key={o.valeur} value={o.valeur}>
                    {o.libelle}
                  </option>
                ))
              : (optionsFiltres[f.nom] ?? []).map((o) => (
                  <option key={o[f.source.valeur]} value={o[f.source.valeur]}>
                    {libelleOption(f.source, o)}
                  </option>
                ))}
          </Select>
        ))}

        <p className="text-sm text-slate-500 sm:ml-auto">
          {nombre} {nombre > 1 ? config.nomPluriel : config.nom}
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
        <p className="py-10 text-center text-slate-500">Chargement…</p>
      ) : (
        <Table
          colonnes={colonnes}
          donnees={filtres_liste}
          onLigneClick={(el) => setSelection(el)}
          vide={
            elements.length === 0 ? config.messageVide : 'Aucun résultat pour ces critères.'
          }
        />
      )}

      {selection && (
        <ReferentielFormModal
          config={config}
          element={selection === 'nouveau' ? null : selection}
          onFermer={() => setSelection(null)}
          onTermine={apresEnregistrement}
        />
      )}
    </div>
  )
}