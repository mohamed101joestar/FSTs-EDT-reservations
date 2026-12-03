import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { Button, Input, Modal, Select } from '../ui'
import { anneesUniversitaires, anneeUniversitaireCourante } from '../../utils/dates'

// edt = null : création. En modification, la filière est verrouillée.
export default function EdtFormModal({ edt, onFermer, onTermine }) {
  const creation = !edt

  const [filieres, setFilieres] = useState([])
  const [filiereId, setFiliereId] = useState(edt ? String(edt.filiere_id) : '')
  const [annee, setAnnee] = useState(edt?.annee_universitaire ?? anneeUniversitaireCourante())
  const [semestre, setSemestre] = useState(edt?.semestre ?? '')
  const [dateDebut, setDateDebut] = useState(edt?.date_debut ?? '')
  const [dateFin, setDateFin] = useState(edt?.date_fin ?? '')
  const [titre, setTitre] = useState(edt?.titre ?? '')
  // Tant que le titre n'a pas été saisi à la main, il est proposé automatiquement
  const [titreSaisi, setTitreSaisi] = useState(!creation)

  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  useEffect(() => {
    let annule = false
    api
      .get('/filieres')
      .then(({ data }) => {
        if (!annule) setFilieres(data)
      })
      .catch(() => {
        if (!annule) setErreur('Impossible de charger la liste des filières.')
      })
    return () => {
      annule = true
    }
  }, [])

  const nomFiliere = (id) => filieres.find((f) => String(f.id) === String(id))?.nom_filiere ?? ''
  const proposerTitre = (id, a, s) => [nomFiliere(id), s.trim(), a].filter(Boolean).join(', ')

  const changerFiliere = (valeur) => {
    setFiliereId(valeur)
    if (!titreSaisi) setTitre(proposerTitre(valeur, annee, semestre))
  }
  const changerAnnee = (valeur) => {
    setAnnee(valeur)
    if (!titreSaisi) setTitre(proposerTitre(filiereId, valeur, semestre))
  }
  const changerSemestre = (valeur) => {
    setSemestre(valeur)
    if (!titreSaisi) setTitre(proposerTitre(filiereId, annee, valeur))
  }
  const changerTitre = (valeur) => {
    setTitre(valeur)
    // Un titre vidé redevient automatique
    setTitreSaisi(valeur !== '')
  }

  const verifier = () => {
    const e = {}
    if (!titre.trim()) e.titre = 'Le titre est obligatoire.'
    if (creation && !filiereId) e.filiere = 'Choisissez une filière.'
    if (!annee) e.annee = 'Choisissez une année.'
    if (!semestre.trim()) e.semestre = 'Le semestre est obligatoire.'
    if (!dateDebut) e.debut = 'La date de début est obligatoire.'
    if (!dateFin) e.fin = 'La date de fin est obligatoire.'
    if (dateDebut && dateFin && dateFin < dateDebut) {
      e.fin = 'La date de fin ne peut pas être avant la date de début.'
    }
    return e
  }

  const enregistrer = async (ev) => {
    ev.preventDefault()
    setErreur('')
    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const corps = {
      titre: titre.trim(),
      annee_universitaire: annee,
      semestre: semestre.trim(),
      date_debut: dateDebut,
      date_fin: dateFin,
    }

    setEnCours(true)
    try {
      if (creation) {
        await api.post('/edts', { ...corps, filiere_id: Number(filiereId) })
      } else {
        await api.put(`/edts/${edt.id}`, corps)
      }
      onTermine(creation ? 'EDT créé.' : 'EDT modifié.')
    } catch (err) {
      // Le backend explique le refus (chevauchement, séances ou demandes concernées, conflits...)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  const pied = (
    <>
      <Button variant="secondary" onClick={onFermer} disabled={enCours}>
        Annuler
      </Button>
      <Button type="submit" form="form-edt" loading={enCours}>
        {creation ? 'Créer' : 'Modifier'}
      </Button>
    </>
  )

  return (
    <Modal ouvert onFermer={onFermer} titre={creation ? 'Nouvel EDT' : "Modifier l'EDT"} pied={pied}>
      <form id="form-edt" onSubmit={enregistrer} noValidate className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        <div>
          <Select
            label="Filière"
            value={filiereId}
            onChange={(e) => changerFiliere(e.target.value)}
            disabled={!creation || enCours}
            error={erreurs.filiere}
          >
            <option value="">Choisir…</option>
            {filieres.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nom_filiere} ({f.niveau_libelle})
              </option>
            ))}
          </Select>
          {!creation && (
            <p className="mt-1 text-xs text-slate-500">La filière d'un EDT ne peut pas être modifiée.</p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Année universitaire"
            value={annee}
            onChange={(e) => changerAnnee(e.target.value)}
            disabled={enCours}
            error={erreurs.annee}
          >
            {anneesUniversitaires(edt?.annee_universitaire).map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Select>
          <Input
            label="Semestre (ex. S5)"
            value={semestre}
            onChange={(e) => changerSemestre(e.target.value)}
            maxLength={10}
            disabled={enCours}
            error={erreurs.semestre}
          />
        </div>

        <Input
          label="Titre"
          value={titre}
          onChange={(e) => changerTitre(e.target.value)}
          maxLength={100}
          disabled={enCours}
          error={erreurs.titre}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Date de début"
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            disabled={enCours}
            error={erreurs.debut}
          />
          <Input
            label="Date de fin"
            type="date"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            disabled={enCours}
            error={erreurs.fin}
          />
        </div>
      </form>
    </Modal>
  )
}