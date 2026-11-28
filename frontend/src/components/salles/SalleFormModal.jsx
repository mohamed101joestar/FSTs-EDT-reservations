import { useEffect, useState } from 'react'
import { Plus, TriangleAlert, X } from 'lucide-react'
import api from '../../api/client'
import { Button, Input, Modal, Select } from '../ui'
import { etatsSalle, typesSalle } from '../../config/salles'

// salle = null : création. lectureSeule : fiche consultable sans modification (enseignant).
export default function SalleFormModal({ salle, lectureSeule, onFermer, onTermine }) {
  const creation = !salle

  const [nom, setNom] = useState(salle?.nom_salle ?? '')
  const [capacite, setCapacite] = useState(salle ? String(salle.capacite) : '')
  const [type, setType] = useState(salle?.type_salle ?? '')
  const [etat, setEtat] = useState(salle?.etat ?? 'disponible')

  // Équipements : { id, nom } (id = null pour un équipement pas encore enregistré)
  const [equipements, setEquipements] = useState(() =>
    salle && lectureSeule ? salle.equipements.map((n) => ({ id: null, nom: n })) : []
  )
  const [initiaux, setInitiaux] = useState([])
  const [equipPret, setEquipPret] = useState(creation || lectureSeule)
  const [nouvelEquip, setNouvelEquip] = useState('')

  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [confirmation, setConfirmation] = useState(false)

  // Modification : la liste des salles ne contient que les noms d'équipements,
  // on charge donc leurs identifiants (nécessaires pour les supprimer).
  useEffect(() => {
    if (creation || lectureSeule) return
    let annule = false
    api
      .get(`/salles/${salle.id}/equipements`)
      .then(({ data }) => {
        if (annule) return
        const liste = data.map((e) => ({ id: e.id, nom: e.nom_equipement }))
        setInitiaux(liste)
        setEquipements(liste)
        setEquipPret(true)
      })
      .catch(() => {
        if (!annule) setErreur("Impossible de charger les équipements de cette salle.")
      })
    return () => {
      annule = true
    }
  }, [creation, lectureSeule, salle])

  const verrouille = lectureSeule || confirmation || enCours

  const ajouterEquipement = () => {
    const valeur = nouvelEquip.trim()
    if (!valeur) return
    if (equipements.some((e) => e.nom.toLowerCase() === valeur.toLowerCase())) {
      setErreurs((p) => ({ ...p, equipement: 'Cet équipement est déjà dans la liste.' }))
      return
    }
    setEquipements([...equipements, { id: null, nom: valeur }])
    setNouvelEquip('')
    setErreurs((p) => ({ ...p, equipement: undefined }))
  }

  const retirerEquipement = (index) => {
    setEquipements(equipements.filter((_, i) => i !== index))
  }

  const enregistrer = async (e) => {
    e.preventDefault()
    if (confirmation || lectureSeule) return
    setErreur('')

    const nomPropre = nom.trim()
    const capaciteNum = Number(capacite)
    const nouvellesErreurs = {}
    if (!nomPropre) nouvellesErreurs.nom = 'Le nom est obligatoire.'
    if (!Number.isInteger(capaciteNum) || capaciteNum <= 0) {
      nouvellesErreurs.capacite = 'Saisissez un nombre entier supérieur à 0.'
    }
    if (!type) nouvellesErreurs.type = 'Choisissez un type.'
    setErreurs(nouvellesErreurs)
    if (Object.keys(nouvellesErreurs).length > 0) return

    setEnCours(true)
    try {
      const corps = { nom_salle: nomPropre, capacite: capaciteNum, type_salle: type, etat }
      let salleId = salle?.id
      if (creation) {
        const { data } = await api.post('/salles', corps)
        salleId = data.salle.id
      } else {
        await api.put(`/salles/${salleId}`, corps)
      }

      // Équipements : on supprime ceux qui ont été retirés, on ajoute les nouveaux
      const retires = initiaux.filter((i) => !equipements.some((eq) => eq.id === i.id))
      const ajoutes = equipements.filter((eq) => !eq.id)
      const resultats = await Promise.allSettled([
        ...retires.map((r) => api.delete(`/salles/${salleId}/equipements/${r.id}`)),
        ...ajoutes.map((a) => api.post(`/salles/${salleId}/equipements`, { nom_equipement: a.nom })),
      ])
      const echecs = resultats.filter((r) => r.status === 'rejected').length

      const texte = creation ? 'Salle créée.' : 'Salle modifiée.'
      if (echecs > 0) {
        onTermine(
          `${texte} Mais ${echecs} modification(s) d'équipement ont échoué : ouvrez la salle pour vérifier.`,
          'avertissement'
        )
      } else {
        onTermine(texte)
      }
    } catch (err) {
      setErreur(err.response?.data?.message || "Impossible de contacter le serveur.")
    } finally {
      setEnCours(false)
    }
  }

  const supprimer = async () => {
    setErreur('')
    setEnCours(true)
    try {
      await api.delete(`/salles/${salle.id}`)
      onTermine('Salle supprimée.')
    } catch (err) {
      // Par exemple : salle utilisée dans une réservation (message renvoyé par l'API)
      setErreur(err.response?.data?.message || "Impossible de contacter le serveur.")
      setConfirmation(false)
    } finally {
      setEnCours(false)
    }
  }

  const titre = lectureSeule ? salle.nom_salle : creation ? 'Nouvelle salle' : 'Modifier la salle'

  const pied = lectureSeule ? (
    <Button variant="secondary" onClick={onFermer}>
      Fermer
    </Button>
  ) : confirmation ? (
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
        <Button
          variant="danger"
          className="mr-auto"
          onClick={() => setConfirmation(true)}
          disabled={enCours}
        >
          Supprimer
        </Button>
      )}
      <Button variant="secondary" onClick={onFermer} disabled={enCours}>
        Annuler
      </Button>
      <Button type="submit" form="form-salle" loading={enCours} disabled={!equipPret}>
        {creation ? 'Créer' : 'Modifier'}
      </Button>
    </>
  )

  return (
    <Modal ouvert onFermer={onFermer} titre={titre} pied={pied}>
      <form id="form-salle" onSubmit={enregistrer} noValidate className="space-y-4">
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
            Supprimer définitivement la salle « {salle.nom_salle} » ? Ses équipements seront
            supprimés avec elle.
          </div>
        )}

        <Input
          label="Nom de la salle"
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          maxLength={50}
          disabled={verrouille}
          error={erreurs.nom}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Capacité (places)"
            type="number"
            min="1"
            step="1"
            value={capacite}
            onChange={(e) => setCapacite(e.target.value)}
            disabled={verrouille}
            error={erreurs.capacite}
          />
          <Select
            label="Type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            disabled={verrouille}
            error={erreurs.type}
          >
            <option value="">Choisir…</option>
            {typesSalle.map((t) => (
              <option key={t.valeur} value={t.valeur}>
                {t.libelle}
              </option>
            ))}
          </Select>
        </div>

        <Select
          label="État"
          value={etat}
          onChange={(e) => setEtat(e.target.value)}
          disabled={verrouille}
        >
          {etatsSalle.map((s) => (
            <option key={s.valeur} value={s.valeur}>
              {s.libelle}
            </option>
          ))}
        </Select>

        <div>
          <p className="mb-1.5 text-sm font-medium text-slate-700">Équipements</p>

          {!equipPret && !erreur ? (
            <p className="text-sm text-slate-500">Chargement des équipements…</p>
          ) : equipements.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun équipement.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {equipements.map((eq, index) => (
                <span
                  key={`${eq.id ?? 'nouveau'}-${eq.nom}`}
                  className={`inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 text-sm text-slate-700 ${
                    verrouille ? 'pr-3' : 'pr-1.5'
                  }`}
                >
                  {eq.nom}
                  {!verrouille && (
                    <button
                      type="button"
                      onClick={() => retirerEquipement(index)}
                      aria-label={`Retirer ${eq.nom}`}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}

          {!verrouille && equipPret && (
            <div className="mt-3 flex items-start gap-2">
              <Input
                className="flex-1"
                placeholder="Ajouter un équipement (ex. Vidéoprojecteur)"
                value={nouvelEquip}
                onChange={(e) => setNouvelEquip(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    ajouterEquipement()
                  }
                }}
                maxLength={100}
                error={erreurs.equipement}
              />
              <Button variant="secondary" icon={Plus} onClick={ajouterEquipement}>
                Ajouter
              </Button>
            </div>
          )}
        </div>
      </form>
    </Modal>
  )
}