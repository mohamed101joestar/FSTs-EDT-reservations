import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Badge, Button, Input, Modal, Select } from '../ui'
import { HORAIRES } from '../../config/horaires'
import { infosStatut, messageAvecRefus } from '../../config/reservations'
import { aujourdhui, cleHoraire, heure, jourDeLaSemaine, nomJour } from '../../utils/calendrier'
import { formaterDate } from '../../utils/dates'
import { trouverOuCreerCreneau } from '../../utils/creneaux'

function Ligne({ label, children }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-28 shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

export default function ReservationDetailModal({ reservation: r, onFermer, onTermine }) {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'

  const [vue, setVue] = useState('detail') // 'detail' | 'rejeter' | 'reaffecter' | 'annuler'
  const [motif, setMotif] = useState('')
  const [salles, setSalles] = useState([])
  const dateActuelle = String(r.date_creneau).slice(0, 10)
  const horaireActuel = cleHoraire(r.heure_debut, r.heure_fin)
  const [salleId, setSalleId] = useState(String(r.salle_id))
  const [date, setDate] = useState(dateActuelle)
  const [horaire, setHoraire] = useState(horaireActuel)
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  const statut = infosStatut(r.statut)
  const enAttente = r.statut === 'en_attente'
  const peutAnnuler =
    ['en_attente', 'confirmee'].includes(r.statut) && (estAdmin || r.enseignant_id === user.id)
  const actionsAdmin = estAdmin && enAttente

  // Les salles ne sont chargées que si l'admin veut réaffecter
  useEffect(() => {
    if (vue !== 'reaffecter' || salles.length > 0) return
    let annule = false
    api
      .get('/salles')
      .then(({ data }) => {
        if (!annule) setSalles(data.filter((s) => s.etat === 'disponible' || s.id === r.salle_id))
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger la liste des salles.')
      })
    return () => {
      annule = true
    }
  }, [vue, salles.length, r.salle_id])

  const executer = async (action) => {
    setErreur('')
    setEnCours(true)
    try {
      await action()
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  const confirmer = () =>
    executer(async () => {
      const { data } = await api.put(`/reservations/${r.id}/traiter`, { statut: 'confirmee' })
      const m = messageAvecRefus('Réservation confirmée.', data.refusees)
      onTermine(m.texte, m.niveau)
    })

  const rejeter = (ev) => {
    ev.preventDefault()
    if (!motif.trim()) {
      setErreurs({ motif: 'Le motif du rejet est obligatoire.' })
      return
    }
    setErreurs({})
    executer(async () => {
      await api.put(`/reservations/${r.id}/traiter`, { statut: 'rejetee', motif_rejet: motif.trim() })
      onTermine('Réservation rejetée.')
    })
  }

  // Horaires proposés : les plages standard, plus l'horaire actuel s'il est différent
  const horaires = HORAIRES.some((h) => h.cle === horaireActuel)
    ? HORAIRES
    : [...HORAIRES, { cle: horaireActuel, debut: heure(r.heure_debut), fin: heure(r.heure_fin) }]

  const reaffecter = (ev) => {
    ev.preventDefault()
    const e = {}
    if (!date) e.date = 'Choisissez une date.'
    else if (date < aujourdhui()) e.date = 'La date ne peut pas être dans le passé.'
    setErreurs(e)
    if (Object.keys(e).length > 0) return

    const salleChangee = salleId !== String(r.salle_id)
    const creneauChange = date !== dateActuelle || horaire !== horaireActuel
    if (!salleChangee && !creneauChange) {
      setErreur("Modifiez la salle, la date ou l'horaire. Pour garder cette réservation telle quelle, utilisez « Confirmer ».")
      return
    }

    executer(async () => {
      const corps = {}
      if (salleChangee) corps.salle_id = Number(salleId)
      if (creneauChange) {
        const h = horaires.find((x) => x.cle === horaire)
        corps.creneau_id = await trouverOuCreerCreneau({
          jour: jourDeLaSemaine(date),
          debut: h.debut,
          fin: h.fin,
          date,
        })
      }
      const { data } = await api.put(`/reservations/${r.id}/reaffecter`, corps)
      const m = messageAvecRefus('Réservation réaffectée et confirmée.', data.refusees)
      onTermine(m.texte, m.niveau)
    })
  }

  const annuler = () =>
    executer(async () => {
      await api.put(`/reservations/${r.id}/annuler`)
      onTermine('Réservation annulée.')
    })

  const retour = () => {
    setErreur('')
    setErreurs({})
    setVue('detail')
  }

  const titres = {
    detail: 'Réservation',
    rejeter: 'Rejeter la demande',
    reaffecter: 'Réaffecter la réservation',
    annuler: 'Annuler la réservation',
  }

  const pieds = {
    detail: (
      <>
        {peutAnnuler && (
          <Button variant="danger" className="mr-auto" onClick={() => setVue('annuler')} disabled={enCours}>
            Annuler la réservation
          </Button>
        )}
        {actionsAdmin ? (
          <>
            <Button
              variant="secondary"
              onClick={() => setVue('rejeter')}
              disabled={enCours}
              className="border-red-300 text-red-600 hover:bg-red-50"
            >
              Rejeter
            </Button>
            <Button variant="secondary" onClick={() => setVue('reaffecter')} disabled={enCours}>
              Réaffecter
            </Button>
            <Button onClick={confirmer} loading={enCours}>
              Confirmer
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onFermer}>
            Fermer
          </Button>
        )}
      </>
    ),
    rejeter: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button type="submit" form="form-rejet" variant="danger" loading={enCours}>
          Rejeter la demande
        </Button>
      </>
    ),
    reaffecter: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button type="submit" form="form-reaffectation" loading={enCours} disabled={salles.length === 0}>
          Réaffecter et confirmer
        </Button>
      </>
    ),
    annuler: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button variant="danger" onClick={annuler} loading={enCours}>
          Oui, annuler
        </Button>
      </>
    ),
  }

  return (
    <Modal ouvert onFermer={onFermer} titre={titres[vue]} pied={pieds[vue]}>
      <div className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        {vue === 'detail' && (
          <>
            <Badge variant={statut.variant}>{statut.libelle}</Badge>
            <dl className="divide-y divide-slate-100">
              {estAdmin && (
                <Ligne label="Enseignant">
                  {r.enseignant_prenom} {r.enseignant_nom}
                </Ligne>
              )}
              <Ligne label="Date">
                {nomJour(dateActuelle)} {formaterDate(dateActuelle)}
              </Ligne>
              <Ligne label="Horaire">
                {heure(r.heure_debut)} – {heure(r.heure_fin)}
              </Ligne>
              <Ligne label="Salle">{r.nom_salle}</Ligne>
              <Ligne label="Groupe">{r.nom_groupe ?? '—'}</Ligne>
              <Ligne label="Événement">{r.evenement}</Ligne>
              <Ligne label="Demandée le">{new Date(r.date_demande).toLocaleDateString('fr-FR')}</Ligne>
              {r.statut === 'rejetee' && <Ligne label="Motif du rejet">{r.motif_rejet}</Ligne>}
            </dl>
            {enAttente && !estAdmin && (
              <p className="text-sm text-slate-500">En attente de validation par l'administration.</p>
            )}
          </>
        )}

        {vue === 'rejeter' && (
          <form id="form-rejet" onSubmit={rejeter} noValidate className="space-y-2">
            <label htmlFor="motif" className="block text-sm font-medium text-slate-700">
              Motif du rejet
            </label>
            <textarea
              id="motif"
              rows={3}
              maxLength={255}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              disabled={enCours}
              className={`w-full rounded-lg border px-3 py-2.5 text-slate-900 focus:outline-none focus:ring-4 ${
                erreurs.motif
                  ? 'border-red-400 focus:ring-red-500/15'
                  : 'border-slate-300 focus:border-brand-500 focus:ring-brand-500/15'
              }`}
            />
            {erreurs.motif && <p className="text-sm text-red-600">{erreurs.motif}</p>}
            <p className="text-xs text-slate-500">
              Ce motif sera visible par l'enseignant. {motif.length}/255
            </p>
          </form>
        )}

        {vue === 'reaffecter' && (
          <form id="form-reaffectation" onSubmit={reaffecter} noValidate className="space-y-4">
            <p className="text-sm text-slate-600">
              Proposez une autre salle, une autre date ou un autre horaire. La réservation sera confirmée
              directement si la nouvelle place est libre.
            </p>
            <Select
              label="Salle"
              value={salleId}
              onChange={(e) => setSalleId(e.target.value)}
              disabled={enCours || salles.length === 0}
            >
              {salles.length === 0 && <option value={salleId}>{r.nom_salle}</option>}
              {salles.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom_salle} ({s.capacite} places)
                </option>
              ))}
            </Select>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Date"
                type="date"
                min={aujourdhui()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={enCours}
                error={erreurs.date}
              />
              <Select label="Horaire" value={horaire} onChange={(e) => setHoraire(e.target.value)} disabled={enCours}>
                {horaires.map((h) => (
                  <option key={h.cle} value={h.cle}>
                    {h.debut} – {h.fin}
                  </option>
                ))}
              </Select>
            </div>
          </form>
        )}

        {vue === 'annuler' && (
          <p className="text-slate-700">
            Annuler la réservation de la salle <strong>{r.nom_salle}</strong> le{' '}
            <strong>{formaterDate(dateActuelle)}</strong> de {heure(r.heure_debut)} à {heure(r.heure_fin)} ?
            {estAdmin && r.enseignant_id !== user.id && " L'enseignant en sera informé."}
          </p>
        )}
      </div>
    </Modal>
  )
}