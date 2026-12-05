import { heure, nomJour } from '../utils/calendrier'
import { formaterDate } from '../utils/dates'

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const jour10 = (d) => String(d).slice(0, 10)

export const horaireTexte = (debut, fin) => `${heure(debut)} – ${heure(fin)}`

export const typesDemande = [
  { valeur: 'annulation_ponctuelle', libelle: 'Annulation', aide: 'Une seule date de la séance est annulée.' },
  { valeur: 'deplacement_ponctuel', libelle: 'Déplacement (une date)', aide: 'Une seule date de la séance est déplacée.' },
  { valeur: 'deplacement_definitif', libelle: 'Déplacement définitif', aide: 'La séance change pour toutes les semaines.' },
]

export const libelleType = (valeur) => typesDemande.find((t) => t.valeur === valeur)?.libelle ?? valeur

export const statutsDemande = [
  { valeur: 'en_attente', libelle: 'En attente', variant: 'warning' },
  { valeur: 'acceptee', libelle: 'Acceptée', variant: 'success' },
  { valeur: 'refusee', libelle: 'Refusée', variant: 'danger' },
]

export const infosStatutDemande = (valeur) =>
  statutsDemande.find((s) => s.valeur === valeur) ?? { libelle: valeur, variant: 'neutral' }

// Les demandes à traiter d'abord
export const ordreStatutDemande = { en_attente: 0, acceptee: 1, refusee: 2 }

// La séance telle qu'elle est aujourd'hui
export const seanceActuelle = (d) =>
  d.date_creneau_actuel
    ? `${nomJour(jour10(d.date_creneau_actuel))} ${formaterDate(d.date_creneau_actuel)}, ${horaireTexte(d.heure_debut_actuelle, d.heure_fin_actuelle)}`
    : `${majuscule(d.jour_actuel)} ${horaireTexte(d.heure_debut_actuelle, d.heure_fin_actuelle)} (chaque semaine)`

// Quelle occurrence est concernée
export const concerne = (d) =>
  d.type_demande === 'deplacement_definitif' ? 'Toutes les semaines' : formaterDate(d.date_occurrence)

// Ce qui est demandé
export function resumeChangement(d) {
  if (d.type_demande === 'annulation_ponctuelle') return 'Annulation de cette date'
  const parties = []
  if (d.nouveau_heure_debut) {
    const horaire = horaireTexte(d.nouveau_heure_debut, d.nouveau_heure_fin)
    parties.push(
      d.nouveau_date_creneau
        ? `${nomJour(jour10(d.nouveau_date_creneau))} ${formaterDate(d.nouveau_date_creneau)}, ${horaire}`
        : `${majuscule(d.nouveau_jour)} ${horaire}`
    )
  }
  if (d.nouvelle_salle) parties.push(`salle ${d.nouvelle_salle}`)
  return parties.join(' · ') || '—'
}