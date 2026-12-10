import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Plus, TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Button, Select } from '../ui'
import { HORAIRES } from '../../config/horaires'
import {
  aujourdhui,
  ajouterJours,
  borner,
  cleHoraire,
  dernierDuMois,
  heure,
  jourCourt,
  jourDeLaSemaine,
  joursDuMois,
  libelleJourComplet,
  libelleMois,
  libelleSemaine,
  lundiDe,
  nomJour,
  premierDuMois,
  seanceALieu,
} from '../../utils/calendrier'
import SeanceFormModal from './SeanceFormModal'
import SeanceDetailsModal from './SeanceDetailsModal'

const VUES = [
  { cle: 'jour', libelle: 'Jour' },
  { cle: 'semaine', libelle: 'Semaine' },
  { cle: 'mois', libelle: 'Mois' },
]

// Une séance s'affiche dans la grille si son horaire correspond exactement à une plage standard
const estStandard = (s) => HORAIRES.some((h) => h.cle === cleHoraire(s.heure_debut, s.heure_fin))

const jour10 = (d) => String(d).slice(0, 10)

// Couleur d'un carreau : l'enseignant voit les siens en jaune et les autres atténués
function styleSeance(estEnseignant, mienne) {
  if (!estEnseignant) return 'border-brand-600 bg-brand-100 text-brand-800'
  return mienne
    ? 'border-accent-500 bg-accent-100 text-amber-900'
    : 'border-brand-600 bg-brand-100 text-brand-800 opacity-60'
}

function Tuile({ seance, style, onClick }) {
  const Balise = onClick ? 'button' : 'div'
  return (
    <Balise
      onClick={onClick}
      className={`w-full rounded-lg border-l-4 px-2.5 py-2 text-left ${style} ${
        onClick ? 'cursor-pointer hover:brightness-95' : ''
      }`}
    >
      <p className="text-sm font-semibold leading-tight">{seance.nom_module}</p>
      <p className="mt-0.5 text-xs">
        {seance.enseignant_prenom} {seance.enseignant_nom}
      </p>
      <p className="text-xs">
        {seance.nom_salle} · {seance.evenement}
      </p>
      <p className="text-xs opacity-80">{seance.groupes.join(', ')}</p>
      {seance.deplacee && (
        <span className="mt-1 inline-block rounded bg-white/70 px-1.5 text-[11px] font-semibold">Déplacée</span>
      )}
    </Balise>
  )
}

// Vues Jour et Semaine : jours en lignes, horaires en colonnes
function Grille({ jours, horaires, edt, tuilesDe, styleDe, onCase, onTuile }) {
  const today = aujourdhui()

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div
        className="grid gap-1.5"
        style={{ gridTemplateColumns: `92px repeat(${horaires.length}, minmax(160px, 1fr))` }}
      >
        <div />
        {horaires.map((h) => (
          <div key={h.cle} className="py-1 text-center text-xs font-semibold text-slate-600">
            {h.debut} – {h.fin}
          </div>
        ))}

        {jours.map((j) => {
          const dansPeriode = j >= edt.date_debut && j <= edt.date_fin
          return (
            <Fragment key={j}>
              <div
                className={`flex flex-col justify-center rounded-lg px-2 ${
                  j === today ? 'bg-brand-50 text-brand-700' : ''
                }`}
              >
                <span className="text-sm font-semibold">{nomJour(j)}</span>
                <span className="text-xs text-slate-500">{jourCourt(j)}</span>
              </div>
              {horaires.map((h) => {
                const cliquable = Boolean(onCase) && dansPeriode
                return (
                  <div
                    key={`${j}-${h.cle}`}
                    title={dansPeriode ? undefined : "Hors de la période de l'EDT"}
                    role={cliquable ? 'button' : undefined}
                    tabIndex={cliquable ? 0 : undefined}
                    onClick={cliquable ? () => onCase(j, h) : undefined}
                    onKeyDown={
                      cliquable
                        ? (e) => {
                            if (e.key === 'Enter' && e.target === e.currentTarget) onCase(j, h)
                          }
                        : undefined
                    }
                    className={`group flex min-h-24 flex-col gap-1 rounded-lg p-1 ${
                      dansPeriode ? 'border border-dashed border-slate-200' : 'bg-slate-100'
                    } ${cliquable ? 'cursor-pointer hover:border-brand-500 hover:bg-brand-50/50' : ''}`}
                  >
                    {tuilesDe(j, h).map((s) => (
                      <Tuile
                        key={s.cle ?? s.id}
                        seance={s}
                        style={styleDe(s)}
                        onClick={
                          onTuile
                            ? (e) => {
                                e.stopPropagation()
                                onTuile(s)
                              }
                            : undefined
                        }
                      />
                    ))}
                    {cliquable && (
                      <span className="pointer-events-none m-auto hidden items-center gap-1 text-xs text-brand-600 group-hover:flex">
                        <Plus className="h-3.5 w-3.5" /> Ajouter
                      </span>
                    )}
                  </div>
                )
              })}
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

// Vue Mois : une case par jour, séances en lignes compactes
function VueMois({ jours, avecDimanche, moisRef, edt, occurrencesDuJour, styleDe, onJour }) {
  const today = aujourdhui()
  const entetes = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].slice(0, avecDimanche ? 7 : 6)

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div
        className="grid min-w-[640px] gap-1.5"
        style={{ gridTemplateColumns: `repeat(${entetes.length}, minmax(0, 1fr))` }}
      >
        {entetes.map((e) => (
          <div key={e} className="py-1 text-center text-xs font-semibold text-slate-600">
            {e}
          </div>
        ))}

        {jours.map((j) => {
          const dansPeriode = j >= edt.date_debut && j <= edt.date_fin
          const horsMois = j.slice(0, 7) !== moisRef.slice(0, 7)
          const seances = dansPeriode
            ? [...occurrencesDuJour(j)].sort((a, b) => a.heure_debut.localeCompare(b.heure_debut))
            : []
          const jourNum = Number(j.slice(8))
          const etiquette = jourNum === 1 ? jourCourt(j) : jourNum

          return (
            <button
              key={j}
              type="button"
              disabled={!dansPeriode}
              onClick={() => onJour(j)}
              className={`flex min-h-28 flex-col gap-1 rounded-lg border p-1.5 text-left ${
                dansPeriode
                  ? 'border-slate-200 bg-white hover:border-brand-500'
                  : 'cursor-default border-transparent bg-slate-100'
              } ${horsMois ? 'opacity-50' : ''}`}
            >
              <span
                className={`flex h-6 min-w-6 items-center justify-center self-start rounded-full px-1 text-xs font-semibold ${
                  j === today ? 'bg-brand-600 text-white' : 'text-slate-600'
                }`}
              >
                {etiquette}
              </span>
              {seances.slice(0, 3).map((s) => (
                <span
                  key={s.cle ?? s.id}
                  className={`truncate rounded border-l-2 px-1.5 py-0.5 text-[11px] ${styleDe(s)}`}
                >
                  {heure(s.heure_debut)} {s.nom_module}
                  {s.deplacee ? ' · déplacée' : ''}
                </span>
              ))}
              {seances.length > 3 && (
                <span className="px-1 text-[11px] text-slate-500">+{seances.length - 3} autre(s)</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function EdtCalendrier({ edt }) {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'
  const estEnseignant = !estAdmin

  const [seances, setSeances] = useState([])
  const [creneaux, setCreneaux] = useState([])
  const [changements, setChangements] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')

  const [vue, setVue] = useState('semaine')
  // On ouvre sur aujourd'hui, ou sur le bord de la période si aujourd'hui est en dehors
  const [dateRef, setDateRef] = useState(() => borner(aujourdhui(), edt.date_debut, edt.date_fin))

  const [groupe, setGroupe] = useState('')
  const [enseignant, setEnseignant] = useState('')
  const [mesSeances, setMesSeances] = useState(false)

  const [formulaire, setFormulaire] = useState(null) // { seance, prefill }
  const [message, setMessage] = useState(null) // { texte, niveau }

  const charger = useCallback(async () => {
    try {
      const [rs, rc, rch] = await Promise.all([
        api.get(`/edts/${edt.id}/seances`),
        api.get('/creneaux'),
        // Annulations et déplacements d'une seule date acceptés
        api.get(`/edts/${edt.id}/changements`).catch(() => ({ data: [] })),
      ])
      setSeances(rs.data)
      setCreneaux(rc.data)
      setChangements(rch.data)
      setErreur('')
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de charger les séances.')
    } finally {
      setChargement(false)
    }
  }, [edt.id])

  useEffect(() => {
    charger()
  }, [charger])

  // Le message de confirmation disparaît tout seul
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), 7000)
    return () => clearTimeout(minuteur)
  }, [message])

  // La liste des séances ne contient pas la date du créneau : on la prend dans la liste des créneaux
  const toutes = useMemo(() => {
    const parId = new Map(creneaux.map((c) => [c.id, c]))
    return seances.map((s) => ({
      ...s,
      date_creneau: parId.get(s.creneau_id)?.date_creneau ? jour10(parId.get(s.creneau_id).date_creneau) : null,
    }))
  }, [seances, creneaux])

  // Colonnes : les plages horaires standard de l'université
  const horaires = HORAIRES

  // Les séances hors de ces plages ne peuvent pas être placées dans la grille : on les signale
  const affichables = useMemo(() => toutes.filter(estStandard), [toutes])
  const horsStandard = useMemo(() => toutes.filter((s) => !estStandard(s)), [toutes])

  const groupesDisponibles = useMemo(() => {
    const parId = new Map()
    toutes.forEach((s) => s.groupe_ids.forEach((id, i) => parId.set(id, s.groupes[i])))
    return [...parId.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  }, [toutes])

  const enseignantsDisponibles = useMemo(() => {
    const parId = new Map()
    toutes.forEach((s) => parId.set(s.enseignant_id, `${s.enseignant_prenom} ${s.enseignant_nom}`))
    return [...parId.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'))
  }, [toutes])

  const visibles = useMemo(
    () =>
      affichables.filter(
        (s) =>
          (!groupe || s.groupe_ids.includes(Number(groupe))) &&
          (!enseignant || String(s.enseignant_id) === enseignant) &&
          (!mesSeances || s.enseignant_id === user.id)
      ),
    [affichables, groupe, enseignant, mesSeances, user.id]
  )

  // ---- Changements ponctuels acceptés ----
  const changementParOccurrence = useMemo(
    () => new Map(changements.map((c) => [`${c.seance_id}|${jour10(c.date_occurrence)}`, c])),
    [changements]
  )
  // Déplacements qui arrivent à une date donnée
  const arrivees = useMemo(() => {
    const parDate = new Map()
    for (const c of changements) {
      if (c.type_demande === 'deplacement_ponctuel' && c.nouveau_creneau_id && c.nouvelle_date) {
        const d = jour10(c.nouvelle_date)
        parDate.set(d, [...(parDate.get(d) ?? []), c])
      }
    }
    return parDate
  }, [changements])

  // Les séances qui ont réellement lieu un jour donné, changements ponctuels appliqués
  const occurrencesDuJour = useCallback(
    (iso, liste = visibles) => {
      const resultat = []
      for (const s of liste) {
        if (!seanceALieu(s, iso, edt)) continue
        const c = changementParOccurrence.get(`${s.id}|${iso}`)
        if (!c) {
          resultat.push(s)
          continue
        }
        if (c.type_demande === 'annulation_ponctuelle') continue // annulée : masquée
        if (!c.nouveau_creneau_id) {
          // même créneau, autre salle
          resultat.push({ ...s, nom_salle: c.nouvelle_salle ?? s.nom_salle, deplacee: true, cle: `${s.id}-${iso}-salle` })
        }
        // sinon la séance a quitté cette date : elle réapparaît à sa nouvelle date
      }
      const parId = new Map(liste.map((s) => [s.id, s]))
      for (const c of arrivees.get(iso) ?? []) {
        const s = parId.get(c.seance_id)
        if (!s) continue
        resultat.push({
          ...s,
          jour: c.nouveau_jour,
          heure_debut: c.nouveau_debut,
          heure_fin: c.nouvelle_fin,
          date_creneau: jour10(c.nouvelle_date),
          nom_salle: c.nouvelle_salle ?? s.nom_salle,
          deplacee: true,
          cle: `${s.id}-${iso}-dep`,
        })
      }
      return resultat
    },
    [visibles, edt, changementParOccurrence, arrivees]
  )

  const tuilesDe = (iso, h) => occurrencesDuJour(iso).filter((s) => cleHoraire(s.heure_debut, s.heure_fin) === h.cle)
  const styleDe = (s) => styleSeance(estEnseignant, s.enseignant_id === user.id)

  // Le dimanche n'apparaît que s'il y a une séance ce jour-là (indépendamment des filtres)
  const lundi = lundiDe(dateRef)
  const semaineAvecDimanche = occurrencesDuJour(ajouterJours(lundi, 6), affichables).length > 0
  const joursSemaine = Array.from({ length: semaineAvecDimanche ? 7 : 6 }, (_, i) => ajouterJours(lundi, i))

  const moisAvecDimanche = useMemo(
    () =>
      joursDuMois(dateRef, true).some(
        (j) => jourDeLaSemaine(j) === 'dimanche' && occurrencesDuJour(j, affichables).length > 0
      ),
    [dateRef, affichables, occurrencesDuJour]
  )

  // ---- Navigation ----
  const decaler = (sens) => {
    if (vue === 'jour') setDateRef(ajouterJours(dateRef, sens))
    else if (vue === 'semaine') setDateRef(ajouterJours(dateRef, 7 * sens))
    else
      setDateRef(sens > 0 ? ajouterJours(dernierDuMois(dateRef), 1) : ajouterJours(premierDuMois(dateRef), -1))
  }

  // On ne navigue pas en dehors de la période de l'EDT
  const precedentImpossible =
    vue === 'jour'
      ? dateRef <= edt.date_debut
      : vue === 'semaine'
        ? lundiDe(dateRef) <= lundiDe(edt.date_debut)
        : premierDuMois(dateRef) <= premierDuMois(edt.date_debut)
  const suivantImpossible =
    vue === 'jour'
      ? dateRef >= edt.date_fin
      : vue === 'semaine'
        ? lundiDe(dateRef) >= lundiDe(edt.date_fin)
        : premierDuMois(dateRef) >= premierDuMois(edt.date_fin)

  const changerVue = (v) => {
    setVue(v)
    if (v === 'jour') setDateRef((d) => borner(d, edt.date_debut, edt.date_fin))
  }

  const etiquette =
    vue === 'jour'
      ? libelleJourComplet(dateRef)
      : vue === 'semaine'
        ? libelleSemaine(joursSemaine[0], joursSemaine[joursSemaine.length - 1])
        : libelleMois(dateRef)

  // ---- Séances : création, modification, suppression ----
  const ouvrirCreation = (prefill) => setFormulaire({ seance: null, prefill })
  const ouvrirSeance = (seance) => setFormulaire({ seance, prefill: null })

  const apresEnregistrement = (texte, demandesBloquees) => {
    setFormulaire(null)
    if (demandesBloquees.length > 0) {
      setMessage({
        niveau: 'avertissement',
        texte: `${texte} ${demandesBloquees.length} demande(s) en attente sont désormais bloquées par cette séance : elles sont à traiter dans les demandes.`,
      })
    } else {
      setMessage({ niveau: 'succes', texte })
    }
    charger()
    window.dispatchEvent(new Event('conflits-changed'))
  }

  if (chargement) return <p className="py-10 text-center text-slate-500">Chargement du calendrier…</p>

  if (erreur) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
      >
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{erreur}</span>
      </div>
    )
  }

  const boutonNav =
    'rounded-lg border border-slate-300 bg-white p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'

  return (
    <div className="space-y-4">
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
          <Button
            icon={Plus}
            onClick={() => ouvrirCreation({ date: borner(dateRef, edt.date_debut, edt.date_fin) })}
          >
            Nouvelle séance
          </Button>
        )}
        <button
          onClick={() => setDateRef(borner(aujourdhui(), edt.date_debut, edt.date_fin))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Aujourd'hui
        </button>
        <button onClick={() => decaler(-1)} disabled={precedentImpossible} aria-label="Précédent" className={boutonNav}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button onClick={() => decaler(1)} disabled={suivantImpossible} aria-label="Suivant" className={boutonNav}>
          <ChevronRight className="h-4 w-4" />
        </button>
        <h2 className="text-base font-semibold text-slate-900">{etiquette}</h2>

        <div className="ml-auto flex overflow-hidden rounded-lg border border-slate-300 bg-white">
          {VUES.map((v) => (
            <button
              key={v.cle}
              onClick={() => changerVue(v.cle)}
              aria-pressed={vue === v.cle}
              className={`px-3.5 py-2 text-sm font-medium ${
                vue === v.cle ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {v.libelle}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Filtrer par groupe"
          className="w-full sm:w-48"
          value={groupe}
          onChange={(e) => setGroupe(e.target.value)}
        >
          <option value="">Tous les groupes</option>
          {groupesDisponibles.map(([id, nom]) => (
            <option key={id} value={id}>
              {nom}
            </option>
          ))}
        </Select>

        {estAdmin ? (
          <Select
            aria-label="Filtrer par enseignant"
            className="w-full sm:w-56"
            value={enseignant}
            onChange={(e) => setEnseignant(e.target.value)}
          >
            <option value="">Tous les enseignants</option>
            {enseignantsDisponibles.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </Select>
        ) : (
          <>
            <button
              onClick={() => setMesSeances(!mesSeances)}
              aria-pressed={mesSeances}
              className={`rounded-lg border px-3.5 py-2.5 text-sm font-medium ${
                mesSeances
                  ? 'border-accent-500 bg-accent-100 text-amber-900'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Mes séances
            </button>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border-l-4 border-accent-500 bg-accent-100" /> Vos séances
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border-l-4 border-brand-600 bg-brand-100 opacity-60" /> Autres séances
              </span>
            </div>
          </>
        )}
      </div>

      {horsStandard.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {horsStandard.length} séance{horsStandard.length > 1 ? 's' : ''} de cet EDT{' '}
            {horsStandard.length > 1 ? 'ont' : 'a'} un horaire hors des plages standard et{' '}
            {horsStandard.length > 1 ? "ne s'affichent" : "ne s'affiche"} pas dans le calendrier :{' '}
            {horsStandard
              .slice(0, 3)
              .map((s) => `${s.nom_module} (${s.jour} ${heure(s.heure_debut)}–${heure(s.heure_fin)})`)
              .join(', ')}
            {horsStandard.length > 3 ? ` et ${horsStandard.length - 3} autre(s)` : ''}.
          </span>
        </div>
      )}

      {vue === 'mois' ? (
        <VueMois
          jours={joursDuMois(dateRef, moisAvecDimanche)}
          avecDimanche={moisAvecDimanche}
          moisRef={dateRef}
          edt={edt}
          occurrencesDuJour={occurrencesDuJour}
          styleDe={styleDe}
          onJour={(j) => {
            setDateRef(j)
            setVue('jour')
          }}
        />
      ) : (
        <Grille
          jours={vue === 'jour' ? [dateRef] : joursSemaine}
          horaires={horaires}
          edt={edt}
          tuilesDe={tuilesDe}
          styleDe={styleDe}
          onCase={estAdmin ? (j, h) => ouvrirCreation({ date: j, horaire: h.cle }) : undefined}
          onTuile={ouvrirSeance}
        />
      )}

      {/* Une occurrence déplacée ne se modifie pas ici : c'est la séance entière qui se modifie, pas cette date */}
      {formulaire && estAdmin && !formulaire.seance?.deplacee && (
        <SeanceFormModal
          edt={edt}
          seance={formulaire.seance}
          prefill={formulaire.prefill}
          onFermer={() => setFormulaire(null)}
          onTermine={apresEnregistrement}
        />
      )}
      {formulaire?.seance && (!estAdmin || formulaire.seance.deplacee) && (
        <SeanceDetailsModal seance={formulaire.seance} onFermer={() => setFormulaire(null)} />
      )}
    </div>
  )
}