import { Button, Modal } from '../ui'
import { heure, nomJour } from '../../utils/calendrier'
import { formaterDate } from '../../utils/dates'

function Ligne({ label, children }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-28 shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

export default function SeanceDetailsModal({ seance, onFermer }) {
  return (
    <Modal
      ouvert
      onFermer={onFermer}
      titre={seance.nom_module}
      pied={
        <Button variant="secondary" onClick={onFermer}>
          Fermer
        </Button>
      }
    >
      <dl className="divide-y divide-slate-100">
        <Ligne label="Enseignant">
          {seance.enseignant_prenom} {seance.enseignant_nom}
        </Ligne>
        <Ligne label="Salle">{seance.nom_salle}</Ligne>
        <Ligne label="Événement">{seance.evenement}</Ligne>
        <Ligne label="Horaire">
          {heure(seance.heure_debut)} – {heure(seance.heure_fin)}
        </Ligne>
        
        {!seance.deplacee && (
          <Ligne label="Fréquence">
            {seance.date_creneau
              ? `Une seule fois, le ${formaterDate(seance.date_creneau)} (${nomJour(seance.date_creneau).toLowerCase()})`
              : `Chaque semaine, le ${seance.jour}`}
          </Ligne>
        )}
        <Ligne label="Groupes">{seance.groupes.join(', ')}</Ligne>
      </dl>
      {seance.deplacee && (
        <p className="mt-3 rounded-lg bg-accent-100 p-3 text-sm text-amber-900">
          Cette séance a été déplacée pour cette date (changement accepté). Le reste de la série n'est pas modifié.
        </p>
      )}
    </Modal>
  )
}