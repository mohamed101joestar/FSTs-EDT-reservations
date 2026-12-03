import api from '../api/client'
import { heure } from './calendrier'

const chercher = (liste, { jour, debut, fin, date }) =>
  liste.find(
    (c) =>
      c.jour === jour &&
      heure(c.heure_debut) === debut &&
      heure(c.heure_fin) === fin &&
      (date ? String(c.date_creneau ?? '').slice(0, 10) === date : !c.date_creneau)
  )

// Retourne l'identifiant du créneau demandé, en le créant automatiquement s'il n'existe pas
export async function trouverOuCreerCreneau(critere) {
  const { data } = await api.get('/creneaux')
  const existant = chercher(data, critere)
  if (existant) return existant.id

  try {
    const { data: reponse } = await api.post('/creneaux', {
      jour: critere.jour,
      heure_debut: critere.debut,
      heure_fin: critere.fin,
      date_creneau: critere.date || null,
    })
    return reponse.creneau.id
  } catch (err) {
    // Créé entre-temps par quelqu'un d'autre : on le retrouve
    const { data: liste } = await api.get('/creneaux')
    const trouve = chercher(liste, critere)
    if (trouve) return trouve.id
    throw err
  }
}