import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { Badge, Button, Input, Modal, Select, Textarea } from '../ui'
import { HORAIRES } from '../../config/horaires'
import {
  concerne,
  infosStatutDemande,
  libelleType,
  resumeChangement,
  seanceActuelle,
} from '../../config/demandes'
import { messageAvecRefus } from '../../config/reservations'
import { joursSemaine } from '../../config/referentiels'
import { aujourdhui, cleHoraire, jourDeLaSemaine } from '../../utils/calendrier'
import { trouverOuCreerCreneau } from '../../utils/creneaux'
import api2 from '../../api/client'

function Ligne({ label, children }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-32 shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

export default function DemandeDetailModal({ demande: d, onFermer, onTermine }) {
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'
  const statut = infosStatutDemande(d.statut)
  const enAttente = d.statut === 'en_attente'
  const actionsAdmin = estAdmin && enAttente
  const peutReaffecter = actionsAdmin && d.type_demande !== 'annulation_ponctuelle'
  const ponctuel = d.type_demande === 'deplacement_ponctuel'

  const [vue, setVue] = useState('detail') // 'detail' | 'refuser' | 'reaffecter'
  const [motifRefus, setMotifRefus] = useState('')
  const [salles, setSalles] = useState(null)
  const [nouvelleDate, setNouvelleDate] = useState(d.nouveau_date_creneau ? String(d.nouveau_date_creneau).slice(0, 10) : '')
  const [nouveauJour, setNouveauJour] = useState(d.nouveau_jour ?? '')
  const [horaire, setHoraire] = useState(d.nouveau_heure_debut ? cleHoraire(d.nouveau_heure_debut, d.nouveau_heure_fin) : '')
  const [salleId, setSalleId] = useState('')
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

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

  const accepter = () =>
    executer(async () => {
      const { data } = await api.put(`/demandes-changement/${d.id}/traiter`, { statut: 'acceptee' })
      const m = messageAvecRefus('Demande acceptée.', data.refusees)
      onTermine(m.texte, m.niveau)
    })

  const refuser = (ev) => {
    ev.preventDefault()
    if (!motifRefus.trim()) {
      setErreurs({ motifRefus: 'Le motif du refus est obligatoire.' })
      return
    }
    setErreurs({})
    executer(async () => {
      await api.put(`/demandes-changement/${d.id}/traiter`, { statut: 'refusee', motif_refus: motifRefus.trim() })
      onTermine('Demande refusée.')
    })
  }

  const ouvrirReaffectation = async () => {
    setErreur('')
    setVue('reaffecter')
    if (salles === null) {
      try {
        const { data } = await api2.get('/salles')
        setSalles(data.filter((s) => s.etat === 'disponible'))
      } catch {
        setSalles([])
        setErreur('Impossible de charger la liste des salles.')
      }
    }
  }

  const reaffecter = (ev) => {
    ev.preventDefault()
    const e = {}
    const dateActuelle = d.nouveau_date_creneau ? String(d.nouveau_date_creneau).slice(0, 10) : ''
    const horaireActuel = d.nouveau_heure_debut ? cleHoraire(d.nouveau_heure_debut, d.nouveau_heure_fin) : ''

    // Le créneau est modifié seulement si un horaire est choisi
    const choisitCreneau = Boolean(horaire)
    if (choisitCreneau) {
      if (ponctuel && !nouvelleDate) e.nouvelleDate = 'Choisissez la nouvelle date.'
      else if (ponctuel && nouvelleDate < aujourdhui()) e.nouvelleDate = 'La date ne peut pas être dans le passé.'
      if (!ponctuel && !nouveauJour) e.nouveauJour = 'Choisissez le nouveau jour.'
    } else if ((ponctuel && nouvelleDate && nouvelleDate !== dateActuelle) || (!ponctuel && nouveauJour && nouveauJour !== (d.nouveau_jour ?? ''))) {
      e.horaire = 'Choisissez aussi un horaire.'
    }
    setErreurs(e)
    if (Object.keys(e).length > 0) return

    const creneauChange =
      choisitCreneau &&
      (horaire !== horaireActuel || (ponctuel ? nouvelleDate !== dateActuelle : nouveauJour !== (d.nouveau_jour ?? '')))
    const salleChangee = salleId !== '' && salleId !== String(d.nouvelle_salle_id ?? '')

    if (!creneauChange && !salleChangee) {
      setErreur("Modifiez le créneau ou la salle. Pour garder la demande telle quelle, utilisez « Accepter ».")
      return
    }

    executer(async () => {
      const corps = {}
      if (salleChangee) corps.nouvelle_salle_id = Number(salleId)
      if (creneauChange) {
        const h = horaires.find((x) => x.cle === horaire)
        corps.nouveau_creneau_id = await trouverOuCreerCreneau({
          jour: ponctuel ? jourDeLaSemaine(nouvelleDate) : nouveauJour,
          debut: h.debut,
          fin: h.fin,
          date: ponctuel ? nouvelleDate : null,
        })
      }
      const { data } = await api.put(`/demandes-changement/${d.id}/reaffecter`, corps)
      const m = messageAvecRefus('Demande réaffectée et acceptée.', data.refusees)
      onTermine(m.texte, m.niveau)
    })
  }

  // Horaires proposés : les plages standard, plus celui de la demande s'il est différent
  const horaireDemande = d.nouveau_heure_debut ? cleHoraire(d.nouveau_heure_debut, d.nouveau_heure_fin) : null
  const horaires =
    horaireDemande && !HORAIRES.some((h) => h.cle === horaireDemande)
      ? [...HORAIRES, { cle: horaireDemande, debut: horaireDemande.split('-')[0], fin: horaireDemande.split('-')[1] }]
      : HORAIRES

  const retour = () => {
    setErreur('')
    setErreurs({})
    setVue('detail')
  }

  const titres = { detail: 'Demande de changement', refuser: 'Refuser la demande', reaffecter: 'Réaffecter la demande' }

  const pieds = {
    detail: actionsAdmin ? (
      <>
        <Button
          variant="secondary"
          onClick={() => setVue('refuser')}
          disabled={enCours}
          className="border-red-300 text-red-600 hover:bg-red-50"
        >
          Refuser
        </Button>
        {peutReaffecter && (
          <Button variant="secondary" onClick={ouvrirReaffectation} disabled={enCours}>
            Réaffecter
          </Button>
        )}
        <Button onClick={accepter} loading={enCours}>
          Accepter
        </Button>
      </>
    ) : (
      <Button variant="secondary" onClick={onFermer}>
        Fermer
      </Button>
    ),
    refuser: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button type="submit" form="form-refus" variant="danger" loading={enCours}>
          Refuser la demande
        </Button>
      </>
    ),
    reaffecter: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button type="submit" form="form-reaffectation-demande" loading={enCours} disabled={salles === null}>
          Réaffecter et accepter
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
            <div className="flex items-center gap-2">
              <Badge variant={statut.variant}>{statut.libelle}</Badge>
              <Badge variant="info">{libelleType(d.type_demande)}</Badge>
            </div>
            <dl className="divide-y divide-slate-100">
              {estAdmin && (
                <Ligne label="Enseignant">
                  {d.enseignant_prenom} {d.enseignant_nom}
                </Ligne>
              )}
              <Ligne label="Séance">
                {d.nom_module} · {d.groupes.join(', ')}
              </Ligne>
              <Ligne label="Actuellement">
                {seanceActuelle(d)}, salle {d.salle_actuelle}
              </Ligne>
              <Ligne label="Concerne">{concerne(d)}</Ligne>
              <Ligne label="Demandé">{resumeChangement(d)}</Ligne>
              {d.motif && <Ligne label="Motif">{d.motif}</Ligne>}
              <Ligne label="Demandée le">{new Date(d.date_demande).toLocaleDateString('fr-FR')}</Ligne>
              {d.statut === 'refusee' && <Ligne label="Motif du refus">{d.motif_refus}</Ligne>}
            </dl>
            {enAttente && !estAdmin && (
              <p className="text-sm text-slate-500">En attente de traitement par l'administration.</p>
            )}
          </>
        )}

        {vue === 'refuser' && (
          <form id="form-refus" onSubmit={refuser} noValidate>
            <Textarea
              label="Motif du refus"
              value={motifRefus}
              onChange={(e) => setMotifRefus(e.target.value)}
              maxLength={255}
              disabled={enCours}
              error={erreurs.motifRefus}
              aide={`Ce motif sera visible par l'enseignant. ${motifRefus.length}/255`}
            />
          </form>
        )}

        {vue === 'reaffecter' && (
          <form id="form-reaffectation-demande" onSubmit={reaffecter} noValidate className="space-y-4">
            <p className="text-sm text-slate-600">
              Proposez une autre destination. La demande sera acceptée directement si elle est possible.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              {ponctuel ? (
                <Input
                  label="Date"
                  type="date"
                  min={aujourdhui()}
                  value={nouvelleDate}
                  onChange={(e) => setNouvelleDate(e.target.value)}
                  disabled={enCours}
                  error={erreurs.nouvelleDate}
                />
              ) : (
                <Select
                  label="Jour"
                  value={nouveauJour}
                  onChange={(e) => setNouveauJour(e.target.value)}
                  disabled={enCours}
                  error={erreurs.nouveauJour}
                >
                  <option value="">Inchangé</option>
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
                disabled={enCours}
                error={erreurs.horaire}
              >
                <option value="">Inchangé</option>
                {horaires.map((h) => (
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
              disabled={enCours || salles === null}
            >
              <option value="">
                {d.nouvelle_salle ? `Garder ${d.nouvelle_salle}` : `Salle actuelle (${d.salle_actuelle})`}
              </option>
              {(salles ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nom_salle} ({s.capacite} places)
                </option>
              ))}
            </Select>
          </form>
        )}
      </div>
    </Modal>
  )
}