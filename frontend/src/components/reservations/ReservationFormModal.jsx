import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Button, Input, Modal, Select } from '../ui'
import { HORAIRES } from '../../config/horaires'
import { messageAvecRefus } from '../../config/reservations'
import { aujourdhui } from '../../utils/calendrier'

export default function ReservationFormModal({ onFermer, onTermine }) {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  const [listes, setListes] = useState(null)
  const [enseignantId, setEnseignantId] = useState('')
  const [date, setDate] = useState('')
  const [horaire, setHoraire] = useState('')
  const [salleId, setSalleId] = useState('')
  const [groupeId, setGroupeId] = useState('')
  const [evenementId, setEvenementId] = useState('')
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    let annule = false
    Promise.all([
      api.get('/salles'),
      api.get('/groupes'),
      api.get('/evenements'),
      estAdmin
        ? api.get('/utilisateurs', { params: { role: 'enseignant', actif: 'true', limit: 200 } })
        : Promise.resolve(null),
    ])
      .then(([s, g, e, u]) => {
        if (annule) return
        setListes({
          salles: s.data.filter((x) => x.etat === 'disponible'),
          groupes: g.data,
          evenements: e.data,
          enseignants: u ? u.data.resultats : [],
        })
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger les listes du formulaire.')
      })
    return () => {
      annule = true
    }
  }, [estAdmin])

  const salle = listes?.salles.find((s) => String(s.id) === salleId)
  const groupe = listes?.groupes.find((g) => String(g.id) === groupeId)
  const depasse = Boolean(salle && groupe) && groupe.effectif > salle.capacite
  const verrouille = enCours || !listes

  const verifier = () => {
    const e = {}
    if (estAdmin && !enseignantId) e.enseignant = 'Choisissez un enseignant.'
    if (!date) e.date = 'Choisissez une date.'
    else if (date < aujourdhui()) e.date = 'La date ne peut pas être dans le passé.'
    if (!horaire) e.horaire = 'Choisissez un horaire.'
    if (!salleId) e.salle = 'Choisissez une salle.'
    if (!groupeId) e.groupe = 'Choisissez un groupe.'
    if (!evenementId) e.evenement = 'Choisissez un événement.'
    return e
  }

  const envoyer = async (ev) => {
    ev.preventDefault()
    setErreur('')
    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const h = HORAIRES.find((x) => x.cle === horaire)
    const corps = {
      salle_id: Number(salleId),
      groupe_id: Number(groupeId),
      evenement_id: Number(evenementId),
      // Le backend retrouve ou crée le créneau correspondant
      date_creneau: date,
      heure_debut: h.debut,
      heure_fin: h.fin,
    }
    if (estAdmin) corps.enseignant_id = Number(enseignantId)

    setEnCours(true)
    try {
      const { data } = await api.post('/reservations', corps)
      if (estAdmin) {
        const m = messageAvecRefus('Réservation créée et confirmée.', data.refusees)
        onTermine(m.texte, m.niveau)
      } else {
        onTermine("Demande envoyée : l'administration doit maintenant la valider.")
      }
    } catch (err) {
      // Le backend explique le refus (salle prise, capacité, conflit, date passée...)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  return (
    <Modal
      ouvert
      onFermer={onFermer}
      titre={estAdmin ? 'Nouvelle réservation' : 'Nouvelle demande de réservation'}
      pied={
        <>
          <Button variant="secondary" onClick={onFermer} disabled={enCours}>
            Annuler
          </Button>
          <Button type="submit" form="form-reservation" loading={enCours} disabled={!listes}>
            {estAdmin ? 'Créer et confirmer' : 'Envoyer la demande'}
          </Button>
        </>
      }
    >
      <form id="form-reservation" onSubmit={envoyer} noValidate className="space-y-4">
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
            ? "La réservation sera confirmée directement si elle respecte les contraintes. Les demandes en attente qui se disputent la même place seront refusées."
            : "Votre demande sera examinée par l'administration. Vous serez notifié de sa décision."}
        </p>

        {estAdmin ? (
          <Select
            label="Enseignant"
            value={enseignantId}
            onChange={(e) => setEnseignantId(e.target.value)}
            disabled={verrouille}
            error={erreurs.enseignant}
          >
            <option value="">Choisir…</option>
            {(listes?.enseignants ?? []).map((e) => (
              <option key={e.id} value={e.id}>
                {e.prenom} {e.nom}
              </option>
            ))}
          </Select>
        ) : (
          <Input label="Enseignant" value={`${user.prenom} ${user.nom}`} readOnly disabled />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Date"
            type="date"
            min={aujourdhui()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={verrouille}
            error={erreurs.date}
          />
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

        <Select
          label="Salle"
          value={salleId}
          onChange={(e) => setSalleId(e.target.value)}
          disabled={verrouille}
          error={erreurs.salle}
        >
          <option value="">Choisir…</option>
          {(listes?.salles ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom_salle} ({s.capacite} places)
            </option>
          ))}
        </Select>

        <div>
          <Select
            label="Groupe"
            value={groupeId}
            onChange={(e) => setGroupeId(e.target.value)}
            disabled={verrouille}
            error={erreurs.groupe}
          >
            <option value="">Choisir…</option>
            {(listes?.groupes ?? []).map((g) => (
              <option key={g.id} value={g.id}>
                {g.nom_groupe} — {g.nom_filiere} ({g.effectif} étudiants)
              </option>
            ))}
          </Select>
          {salle && groupe && (
            <p className={`mt-1 text-xs ${depasse ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
              {groupe.effectif} étudiants pour {salle.capacite} places
              {depasse ? ' : cette salle est trop petite pour ce groupe.' : '.'}
            </p>
          )}
        </div>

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
      </form>
    </Modal>
  )
}