import { useEffect, useMemo, useState } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import api from '../../api/client'
import { Button, Input, Modal, Select } from '../ui'
import { HORAIRES } from '../../config/horaires'
import { joursSemaine } from '../../config/referentiels'
import { cleHoraire, jourDeLaSemaine, nomJour } from '../../utils/calendrier'
import { formaterDate } from '../../utils/dates'
import { trouverOuCreerCreneau } from '../../utils/creneaux'

// seance = null : création. prefill : { date, horaire } venant de la case cliquée.
export default function SeanceFormModal({ edt, seance, prefill, onFermer, onTermine }) {
  const creation = !seance

  const [listes, setListes] = useState(null)
  const [moduleId, setModuleId] = useState(seance ? String(seance.module_id) : '')
  const [enseignantId, setEnseignantId] = useState(seance ? String(seance.enseignant_id) : '')
  const [evenementId, setEvenementId] = useState(seance ? String(seance.evenement_id) : '')
  const [salleId, setSalleId] = useState(seance ? String(seance.salle_id) : '')
  const [groupeIds, setGroupeIds] = useState(seance ? seance.groupe_ids : [])
  const [horaire, setHoraire] = useState(
    seance ? cleHoraire(seance.heure_debut, seance.heure_fin) : (prefill?.horaire ?? '')
  )
  // Par défaut une séance se répète chaque semaine
  const [frequence, setFrequence] = useState(seance?.date_creneau ? 'unique' : 'hebdo')
  const [jour, setJour] = useState(
    seance?.jour ?? (prefill?.date ? jourDeLaSemaine(prefill.date) : 'lundi')
  )
  const [date, setDate] = useState(seance?.date_creneau ?? prefill?.date ?? '')

  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [confirmation, setConfirmation] = useState(false)

  useEffect(() => {
    let annule = false
    Promise.all([
      api.get('/modules'),
      api.get('/utilisateurs', { params: { role: 'enseignant', actif: 'true', limit: 200 } }),
      api.get('/evenements'),
      api.get('/salles'),
      api.get('/groupes'),
    ])
      .then(([m, u, e, s, g]) => {
        if (annule) return
        setListes({
          modules: m.data,
          enseignants: u.data.resultats,
          evenements: e.data,
          salles: s.data,
          // Seuls les groupes de la filière de l'EDT sont proposés
          groupes: g.data.filter((x) => x.filiere_id === edt.filiere_id),
        })
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger les listes du formulaire.')
      })
    return () => {
      annule = true
    }
  }, [edt.filiere_id])

  // En modification, on garde l'enseignant et la salle actuels même s'ils ne sont plus proposables
  const enseignants = useMemo(() => {
    if (!listes) return []
    const liste = [...listes.enseignants]
    if (seance && !liste.some((e) => e.id === seance.enseignant_id)) {
      liste.push({ id: seance.enseignant_id, nom: seance.enseignant_nom, prenom: seance.enseignant_prenom, inactif: true })
    }
    return liste.sort((a, b) => `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, 'fr'))
  }, [listes, seance])

  const salles = useMemo(
    () => (listes ? listes.salles.filter((s) => s.etat === 'disponible' || String(s.id) === salleId) : []),
    [listes, salleId]
  )

  const salle = listes?.salles.find((s) => String(s.id) === salleId)
  const effectif = groupeIds.reduce(
    (total, id) => total + (listes?.groupes.find((g) => g.id === id)?.effectif ?? 0),
    0
  )
  const depasse = Boolean(salle) && effectif > salle.capacite
  const groupesRestants = (listes?.groupes ?? []).filter((g) => !groupeIds.includes(g.id))

  const verrouille = confirmation || enCours || !listes

  const verifier = () => {
    const e = {}
    if (!moduleId) e.module = 'Choisissez un module.'
    if (!enseignantId) e.enseignant = 'Choisissez un enseignant.'
    if (!evenementId) e.evenement = 'Choisissez un événement.'
    if (!horaire) e.horaire = 'Choisissez un horaire.'
    if (!salleId) e.salle = 'Choisissez une salle.'
    if (groupeIds.length === 0) e.groupes = 'Choisissez au moins un groupe.'
    if (frequence === 'unique') {
      if (!date) e.date = 'Choisissez une date.'
      else if (date < edt.date_debut || date > edt.date_fin) {
        e.date = `La date doit être comprise entre le ${formaterDate(edt.date_debut)} et le ${formaterDate(edt.date_fin)}.`
      }
    }
    return e
  }

  const enregistrer = async (ev) => {
    ev.preventDefault()
    if (confirmation) return
    setErreur('')
    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const h = HORAIRES.find((x) => x.cle === horaire)
    const unique = frequence === 'unique'

    setEnCours(true)
    try {
      // Le créneau est retrouvé, ou créé automatiquement s'il n'existe pas encore
      const creneauId = await trouverOuCreerCreneau({
        jour: unique ? jourDeLaSemaine(date) : jour,
        debut: h.debut,
        fin: h.fin,
        date: unique ? date : null,
      })
      const corps = {
        enseignant_id: Number(enseignantId),
        module_id: Number(moduleId),
        salle_id: Number(salleId),
        creneau_id: creneauId,
        evenement_id: Number(evenementId),
        groupe_ids: groupeIds,
      }
      const reponse = creation
        ? await api.post(`/edts/${edt.id}/seances`, corps)
        : await api.put(`/edts/${edt.id}/seances/${seance.id}`, corps)
      onTermine(creation ? 'Séance créée.' : 'Séance modifiée.', reponse.data.demandes_en_conflit ?? [])
    } catch (err) {
      // Le backend explique le refus (salle, enseignant ou groupe déjà pris, capacité...)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  const supprimer = async () => {
    setErreur('')
    setEnCours(true)
    try {
      await api.delete(`/edts/${edt.id}/seances/${seance.id}`)
      onTermine('Séance supprimée.', [])
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
      setConfirmation(false)
    } finally {
      setEnCours(false)
    }
  }

  const pied = confirmation ? (
    <>
      <Button variant="secondary" onClick={() => setConfirmation(false)} disabled={enCours}>
        Annuler
      </Button>
      <Button variant="danger" onClick={supprimer} loading={enCours}>
        Oui, supprimer
      </Button>
    </>
  ) : (
    <>
      {!creation && (
        <Button variant="danger" className="mr-auto" onClick={() => setConfirmation(true)} disabled={enCours}>
          Supprimer
        </Button>
      )}
      <Button variant="secondary" onClick={onFermer} disabled={enCours}>
        Annuler
      </Button>
      <Button type="submit" form="form-seance" loading={enCours} disabled={!listes}>
        {creation ? 'Créer' : 'Modifier'}
      </Button>
    </>
  )

  return (
    <Modal ouvert onFermer={onFermer} titre={creation ? 'Nouvelle séance' : 'Modifier la séance'} pied={pied}>
      <form id="form-seance" onSubmit={enregistrer} noValidate className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        {confirmation && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Supprimer la séance « {seance.nom_module} » du {seance.jour}{' '}
            {seance.heure_debut.slice(0, 5)}–{seance.heure_fin.slice(0, 5)} ?
            {!seance.date_creneau && ' Elle revient chaque semaine : elle disparaîtra de tout le calendrier de cet EDT.'}
          </div>
        )}

        {!listes && !erreur && <p className="text-sm text-slate-500">Chargement du formulaire…</p>}

        <Select
          label="Module"
          value={moduleId}
          onChange={(e) => setModuleId(e.target.value)}
          disabled={verrouille}
          error={erreurs.module}
        >
          <option value="">Choisir…</option>
          {(listes?.modules ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom_module} ({m.code_module})
            </option>
          ))}
        </Select>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Enseignant"
            value={enseignantId}
            onChange={(e) => setEnseignantId(e.target.value)}
            disabled={verrouille}
            error={erreurs.enseignant}
          >
            <option value="">Choisir…</option>
            {enseignants.map((e) => (
              <option key={e.id} value={e.id}>
                {e.prenom} {e.nom}
                {e.inactif ? ' (compte désactivé)' : ''}
              </option>
            ))}
          </Select>
          <Select
            label="Événement"
            value={evenementId}
            onChange={(e) => setEvenementId(e.target.value)}
            disabled={verrouille}
            error={erreurs.evenement}
          >
            <option value="">Choisir…</option>
            {(listes?.evenements ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.libelle}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Horaire"
            value={horaire}
            onChange={(e) => setHoraire(e.target.value)}
            disabled={verrouille}
            error={erreurs.horaire}
          >
            <option value="">Choisir…</option>
            {HORAIRES.map((h) => (
              <option key={h.cle} value={h.cle}>
                {h.debut} – {h.fin}
              </option>
            ))}
          </Select>
          <Select
            label="Fréquence"
            value={frequence}
            onChange={(e) => setFrequence(e.target.value)}
            disabled={verrouille}
          >
            <option value="hebdo">Chaque semaine</option>
            <option value="unique">Une seule fois</option>
          </Select>
        </div>

        {frequence === 'hebdo' ? (
          <Select label="Jour" value={jour} onChange={(e) => setJour(e.target.value)} disabled={verrouille}>
            {joursSemaine.map((j) => (
              <option key={j.valeur} value={j.valeur}>
                {j.libelle}
              </option>
            ))}
          </Select>
        ) : (
          <div>
            <Input
              label="Date"
              type="date"
              min={edt.date_debut}
              max={edt.date_fin}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={verrouille}
              error={erreurs.date}
            />
            {date && <p className="mt-1 text-xs text-slate-500">Ce jour-là : {nomJour(date)}.</p>}
          </div>
        )}

        <Select
          label="Salle"
          value={salleId}
          onChange={(e) => setSalleId(e.target.value)}
          disabled={verrouille}
          error={erreurs.salle}
        >
          <option value="">Choisir…</option>
          {salles.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom_salle} ({s.capacite} places){s.etat !== 'disponible' ? ` — ${s.etat.replace('_', ' ')}` : ''}
            </option>
          ))}
        </Select>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Groupes de la filière {edt.nom_filiere}</p>
          {groupeIds.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">
              {groupeIds.map((id) => {
                const g = listes?.groupes.find((x) => x.id === id)
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1.5 text-sm text-slate-700"
                  >
                    {g ? g.nom_groupe : `Groupe ${id}`}
                    {!verrouille && (
                      <button
                        type="button"
                        onClick={() => setGroupeIds(groupeIds.filter((x) => x !== id))}
                        aria-label={`Retirer ${g?.nom_groupe ?? 'le groupe'}`}
                        className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </span>
                )
              })}
            </div>
          )}
          <Select
            aria-label="Ajouter un groupe"
            value=""
            onChange={(e) => e.target.value && setGroupeIds([...groupeIds, Number(e.target.value)])}
            disabled={verrouille || groupesRestants.length === 0}
            error={erreurs.groupes}
          >
            <option value="">
              {groupesRestants.length === 0 && listes ? 'Aucun autre groupe dans cette filière' : '+ Ajouter un groupe…'}
            </option>
            {groupesRestants.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nom_groupe} ({g.effectif} étudiants)
              </option>
            ))}
          </Select>

          {salle && groupeIds.length > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-slate-500">
                <span>Effectif total</span>
                <span className={depasse ? 'font-semibold text-red-600' : ''}>
                  {effectif} / {salle.capacite} places
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100">
                <div
                  className={`h-1.5 rounded-full ${depasse ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, (effectif / salle.capacite) * 100)}%` }}
                />
              </div>
              {depasse && <p className="mt-1 text-xs text-red-600">Cette salle est trop petite pour ces groupes.</p>}
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}