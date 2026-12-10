import { useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { Badge, Button, Modal } from '../ui'
import ReservationDetailModal from '../reservations/ReservationDetailModal'
import DemandeDetailModal from '../demandes/DemandeDetailModal'
import { infosEtatConflit, libelleTypeConflit } from '../../config/conflits'
import { concerne, horaireTexte, infosStatutDemande, libelleType } from '../../config/demandes'
import { infosStatut } from '../../config/reservations'
import { dateHeure } from '../../config/historique'
import { nomJour } from '../../utils/calendrier'
import { formaterDate } from '../../utils/dates'

function Membre({ resume, statut, traitable, onTraiter, chargement }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-900">{resume.titre}</p>
        <p className="mt-0.5 text-xs text-slate-500">{resume.detail}</p>
      </div>
      <Badge variant={statut.variant}>{statut.libelle}</Badge>
      {traitable && (
        <Button size="sm" variant="secondary" onClick={onTraiter} disabled={chargement}>
          Traiter
        </Button>
      )}
    </li>
  )
}

export default function ConflitDetailModal({ conflit: c, onFermer, onTermine }) {
  const [traitement, setTraitement] = useState(null) // { type, objet }
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState('')
  const etat = infosEtatConflit(c.statut)

  // Les fenêtres de traitement ont besoin de la demande complète : on la retrouve dans la liste
  const traiter = async (type, id) => {
    setErreur('')
    setChargement(true)
    try {
      const { data } = await api.get(type === 'reservation' ? '/reservations' : '/demandes-changement')
      const objet = data.find((x) => x.id === id)
      if (!objet) {
        setErreur("Cet élément est introuvable : il a peut-être été supprimé.")
        return
      }
      setTraitement({ type, objet })
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de charger cet élément.')
    } finally {
      setChargement(false)
    }
  }

  return (
    <>
      <Modal
        ouvert
        onFermer={onFermer}
        titre="Conflit"
        pied={
          <Button variant="secondary" onClick={onFermer}>
            Fermer
          </Button>
        }
      >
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

          <div className="flex items-center gap-2">
            <Badge variant={etat.variant}>{etat.libelle}</Badge>
            <Badge variant="info">{libelleTypeConflit(c.type_conflit)}</Badge>
            <span className="text-xs text-slate-500">Détecté le {dateHeure(c.date_detection)}</span>
          </div>

          <p className="text-sm text-slate-800">{c.description}</p>

          {c.statut === 'ouvert' ? (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              Traitez l'une des demandes ci-dessous : si vous en acceptez une, les demandes concurrentes sont refusées
              automatiquement et le conflit disparaît.
            </p>
          ) : (
            <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
              Ce conflit est résolu : il n'y a plus de demande en attente qui se dispute cette place.
            </p>
          )}

          {c.reservations.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700">Réservations</p>
              <ul className="divide-y divide-slate-100">
                {c.reservations.map((r) => (
                  <Membre
                    key={`r${r.id}`}
                    resume={{
                      titre: `${r.enseignant_prenom} ${r.enseignant_nom} · ${r.nom_salle}`,
                      detail: `${r.nom_groupe ?? '—'} · ${nomJour(String(r.date_creneau).slice(0, 10))} ${formaterDate(
                        r.date_creneau
                      )}, ${horaireTexte(r.heure_debut, r.heure_fin)}`,
                    }}
                    statut={infosStatut(r.statut)}
                    traitable={r.statut === 'en_attente'}
                    onTraiter={() => traiter('reservation', r.id)}
                    chargement={chargement}
                  />
                ))}
              </ul>
            </div>
          )}

          {c.demandes.length > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-700">Demandes de changement</p>
              <ul className="divide-y divide-slate-100">
                {c.demandes.map((d) => (
                  <Membre
                    key={`d${d.id}`}
                    resume={{
                      titre: `${d.enseignant_prenom} ${d.enseignant_nom} · ${libelleType(d.type_demande)}`,
                      detail: `${d.nom_module} · ${concerne(d)} · salle ${d.nouvelle_salle ?? d.salle_actuelle}`,
                    }}
                    statut={infosStatutDemande(d.statut)}
                    traitable={d.statut === 'en_attente'}
                    onTraiter={() => traiter('demande', d.id)}
                    chargement={chargement}
                  />
                ))}
              </ul>
            </div>
          )}
        </div>
      </Modal>

      {traitement?.type === 'reservation' && (
        <ReservationDetailModal
          reservation={traitement.objet}
          onFermer={() => setTraitement(null)}
          onTermine={onTermine}
        />
      )}
      {traitement?.type === 'demande' && (
        <DemandeDetailModal demande={traitement.objet} onFermer={() => setTraitement(null)} onTermine={onTermine} />
      )}
    </>
  )
}