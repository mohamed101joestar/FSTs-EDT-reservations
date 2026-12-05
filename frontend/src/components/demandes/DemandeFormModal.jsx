import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Modal, Select, Textarea } from '../ui'
import { HORAIRES } from '../../config/horaires'
import { horaireTexte, typesDemande } from '../../config/demandes'
import { messageAvecRefus } from '../../config/reservations'
import { joursSemaine } from '../../config/referentiels'
import { aujourdhui, jourDeLaSemaine } from '../../utils/calendrier'
import { formaterDate } from '../../utils/dates'

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)

const libelleSeance = (s) => {
  const quand = s.date_creneau ? `le ${formaterDate(s.date_creneau)}` : majuscule(s.jour)
  return `${s.nom_module} · ${s.groupes.join(', ')} · ${quand} ${horaireTexte(s.heure_debut, s.heure_fin)} (${s.edt_titre})`
}

export default function DemandeFormModal({ onFermer, onTermine }) {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  const [enseignants, setEnseignants] = useState([])
  const [salles, setSalles] = useState([])
  const [seances, setSeances] = useState(null) // null : pas encore chargées
  const [enseignantId, setEnseignantId] = useState('')
  const [seanceId, setSeanceId] = useState('')
  const [type, setType] = useState('')
  const [dateOcc, setDateOcc] = useState('')
  const [changerCreneau, setChangerCreneau] = useState(false)
  const [changerSalle, setChangerSalle] = useState(false)
  const [nouvelleDate, setNouvelleDate] = useState('')
  const [nouveauJour, setNouveauJour] = useState('')
  const [horaire, setHoraire] = useState('')
  const [salleId, setSalleId] = useState('')
  const [motif, setMotif] = useState('')
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  // Salles disponibles, et enseignants pour l'admin
  useEffect(() => {
    let annule = false
    api
      .get('/salles')
      .then(({ data }) => {
        if (!annule) setSalles(data.filter((s) => s.etat === 'disponible'))
      })
      .catch(() => {})
    if (estAdmin) {
      api
        .get('/utilisateurs', { params: { role: 'enseignant', actif: 'true', limit: 200 } })
        .then(({ data }) => {
          if (!annule) setEnseignants(data.resultats)
        })
        .catch(() => {
          if (!annule) setErreur('Impossible de charger la liste des enseignants.')
        })
    }
    return () => {
      annule = true
    }
  }, [estAdmin])

  // Séances sur lesquelles un changement peut être demandé
  useEffect(() => {
    if (estAdmin && !enseignantId) return
    let annule = false
    api
      .get('/demandes-changement/seances', { params: estAdmin ? { enseignant_id: enseignantId } : {} })
      .then(({ data }) => {
        if (!annule) setSeances(data)
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les séances.')
      })
    return () => {
      annule = true
    }
  }, [estAdmin, enseignantId])

  const seance = seances?.find((s) => String(s.id) === seanceId)
  const datee = Boolean(seance?.date_creneau)
  const ponctuel = type === 'annulation_ponctuelle' || type === 'deplacement_ponctuel'
  const deplacement = Boolean(type) && type !== 'annulation_ponctuelle'
  // Une séance à date unique n'a qu'une occurrence : sa date
  const dateConcernee = datee ? String(seance.date_creneau).slice(0, 10) : dateOcc
  // Un déplacement définitif garde le type de la séance : il n'a pas de sens pour une séance à date unique
  const typesProposes = datee ? typesDemande.filter((t) => t.valeur !== 'deplacement_definitif') : typesDemande
  const verrouille = enCours

  const changerEnseignant = (v) => {
    setEnseignantId(v)
    setSeances(null)
    setSeanceId('')
    setType('')
    setErreur('')
  }

  const changerSeance = (v) => {
    setSeanceId(v)
    setType('')
    setDateOcc('')
  }

  const changerType = (v) => {
    setType(v)
    setChangerCreneau(v !== '' && v !== 'annulation_ponctuelle')
    setChangerSalle(false)
    setErreurs({})
  }

  const verifier = () => {
    const e = {}
    if (estAdmin && !enseignantId) e.enseignant = 'Choisissez un enseignant.'
    if (!seanceId) e.seance = 'Choisissez une séance.'
    if (!type) e.type = 'Choisissez le type de changement.'

    if (seance && ponctuel) {
      if (!dateConcernee) e.dateOcc = 'Choisissez la date concernée.'
      else if (dateConcernee < aujourdhui()) e.dateOcc = 'La date ne peut pas être dans le passé.'
      else if (!datee && jourDeLaSemaine(dateConcernee) !== seance.jour) {
        e.dateOcc = `Cette séance a lieu le ${seance.jour} : choisissez un ${seance.jour}.`
      } else if (!datee && (dateConcernee < seance.edt_debut || dateConcernee > seance.edt_fin)) {
        e.dateOcc = `La date doit être comprise entre le ${formaterDate(seance.edt_debut)} et le ${formaterDate(seance.edt_fin)}.`
      }
    }

    if (deplacement) {
      if (!changerCreneau && !changerSalle) e.changement = 'Indiquez ce qui change : le créneau et/ou la salle.'
      if (changerCreneau) {
        if (!horaire) e.horaire = 'Choisissez un horaire.'
        if (type === 'deplacement_ponctuel') {
          if (!nouvelleDate) e.nouvelleDate = 'Choisissez la nouvelle date.'
          else if (nouvelleDate < aujourdhui()) e.nouvelleDate = 'La date ne peut pas être dans le passé.'
          else if (seance && (nouvelleDate < seance.edt_debut || nouvelleDate > seance.edt_fin)) {
            e.nouvelleDate = `La date doit être comprise entre le ${formaterDate(seance.edt_debut)} et le ${formaterDate(seance.edt_fin)}.`
          }
        } else if (!nouveauJour) {
          e.nouveauJour = 'Choisissez le nouveau jour.'
        }
      }
      if (changerSalle && !salleId) e.salle = 'Choisissez une salle.'
    }
    return e
  }

  const envoyer = async (ev) => {
    ev.preventDefault()
    setErreur('')
    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const corps = { type_demande: type, seance_id: Number(seanceId) }
    if (ponctuel) corps.date_occurrence = dateConcernee
    if (deplacement && changerCreneau) {
      const h = HORAIRES.find((x) => x.cle === horaire)
      // Le backend retrouve ou crée le créneau de destination
      corps.nouveau_creneau =
        type === 'deplacement_ponctuel'
          ? { date_creneau: nouvelleDate, heure_debut: h.debut, heure_fin: h.fin }
          : { jour: nouveauJour, heure_debut: h.debut, heure_fin: h.fin }
    }
    if (deplacement && changerSalle) corps.nouvelle_salle_id = Number(salleId)
    if (motif.trim()) corps.motif = motif.trim()
    if (estAdmin) corps.enseignant_id = Number(enseignantId)

    setEnCours(true)
    try {
      const { data } = await api.post('/demandes-changement', corps)
      if (estAdmin) {
        const m = messageAvecRefus('Changement enregistré et accepté.', data.refusees)
        onTermine(m.texte, m.niveau)
      } else {
        onTermine("Demande envoyée : l'administration doit maintenant la traiter.")
      }
    } catch (err) {
      // Le backend explique le refus (date invalide, conflit, demande déjà en cours...)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  return (
    <Modal
      ouvert
      onFermer={onFermer}
      titre={estAdmin ? 'Nouveau changement' : 'Nouvelle demande de changement'}
      pied={
        <>
          <Button variant="secondary" onClick={onFermer} disabled={enCours}>
            Annuler
          </Button>
          <Button type="submit" form="form-demande" loading={enCours} disabled={!seance}>
            {estAdmin ? 'Enregistrer et accepter' : 'Envoyer la demande'}
          </Button>
        </>
      }
    >
      <form id="form-demande" onSubmit={envoyer} noValidate className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          {estAdmin
            ? "Le changement sera accepté directement s'il respecte les contraintes. Les demandes en attente qui se disputent la même place seront refusées."
            : "Votre demande sera examinée par l'administration. Vous serez notifié de sa décision."}
        </p>

        {estAdmin && (
          <Select
            label="Enseignant"
            value={enseignantId}
            onChange={(e) => changerEnseignant(e.target.value)}
            disabled={verrouille}
            error={erreurs.enseignant}
          >
            <option value="">Choisir…</option>
            {enseignants.map((e) => (
              <option key={e.id} value={e.id}>
                {e.prenom} {e.nom}
              </option>
            ))}
          </Select>
        )}

        <div>
          <Select
            label="Séance concernée"
            value={seanceId}
            onChange={(e) => changerSeance(e.target.value)}
            disabled={verrouille || seances === null}
            error={erreurs.seance}
          >
            <option value="">
              {seances === null ? (estAdmin && !enseignantId ? "Choisissez d'abord un enseignant" : 'Chargement…') : 'Choisir…'}
            </option>
            {(seances ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {libelleSeance(s)}
              </option>
            ))}
          </Select>
          {seances && seances.length === 0 && (
            <p className="mt-1 text-xs text-slate-500">Aucune séance à venir sur laquelle demander un changement.</p>
          )}
        </div>

        {seance && (
          <Select
            label="Type de changement"
            value={type}
            onChange={(e) => changerType(e.target.value)}
            disabled={verrouille}
            error={erreurs.type}
          >
            <option value="">Choisir…</option>
            {typesProposes.map((t) => (
              <option key={t.valeur} value={t.valeur}>
                {t.libelle}
              </option>
            ))}
          </Select>
        )}
        {type && <p className="-mt-2 text-xs text-slate-500">{typesDemande.find((t) => t.valeur === type)?.aide}</p>}

        {seance && ponctuel && (
          <div>
            <Input
              label="Date concernée"
              type="date"
              min={seance.edt_debut > aujourdhui() ? seance.edt_debut : aujourdhui()}
              max={seance.edt_fin}
              value={dateConcernee}
              onChange={(e) => setDateOcc(e.target.value)}
              disabled={verrouille || datee}
              error={erreurs.dateOcc}
            />
            {!datee && (
              <p className="mt-1 text-xs text-slate-500">Cette séance a lieu chaque {seance.jour}.</p>
            )}
          </div>
        )}

        {seance && deplacement && (
          <div className="space-y-4 rounded-lg border border-slate-200 p-4">
            <p className="text-sm font-medium text-slate-700">Ce qui change</p>
            {erreurs.changement && <p className="text-sm text-red-600">{erreurs.changement}</p>}

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={changerCreneau}
                  onChange={(e) => setChangerCreneau(e.target.checked)}
                  disabled={verrouille}
                  className="h-4 w-4 rounded border-slate-300"
                />
                {type === 'deplacement_ponctuel' ? "Changer la date et l'horaire" : "Changer le jour et l'horaire"}
              </label>
              {changerCreneau && (
                <div className="grid gap-4 pl-6 sm:grid-cols-2">
                  {type === 'deplacement_ponctuel' ? (
                    <Input
                      label="Nouvelle date"
                      type="date"
                      min={aujourdhui()}
                      max={seance.edt_fin}
                      value={nouvelleDate}
                      onChange={(e) => setNouvelleDate(e.target.value)}
                      disabled={verrouille}
                      error={erreurs.nouvelleDate}
                    />
                  ) : (
                    <Select
                      label="Nouveau jour"
                      value={nouveauJour}
                      onChange={(e) => setNouveauJour(e.target.value)}
                      disabled={verrouille}
                      error={erreurs.nouveauJour}
                    >
                      <option value="">Choisir…</option>
                      {joursSemaine.map((j) => (
                        <option key={j.valeur} value={j.valeur}>
                          {j.libelle}
                        </option>
                      ))}
                    </Select>
                  )}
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
                </div>
              )}
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={changerSalle}
                  onChange={(e) => setChangerSalle(e.target.checked)}
                  disabled={verrouille}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Changer la salle (actuellement : {seance.nom_salle})
              </label>
              {changerSalle && (
                <div className="pl-6">
                  <Select
                    label="Nouvelle salle"
                    value={salleId}
                    onChange={(e) => setSalleId(e.target.value)}
                    disabled={verrouille}
                    error={erreurs.salle}
                  >
                    <option value="">Choisir…</option>
                    {salles.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nom_salle} ({s.capacite} places)
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>
          </div>
        )}

        {seance && type && (
          <Textarea
            label="Motif (facultatif)"
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
            maxLength={255}
            disabled={verrouille}
            aide={`${motif.length}/255`}
          />
        )}
      </form>
    </Modal>
  )
}