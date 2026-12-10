import { aujourdhui, ajouterJours, nomJour } from '../utils/calendrier'

const PALETTE = ['#1f5bc0', '#4f86d6', '#f0b429', '#dc2626', '#8b5cf6', '#0891b2', '#db2777']
const COULEUR_RESERVATIONS = '#10b981'

// Une couleur par type d'activité, toujours la même dans tous les graphiques.
// Les types viennent de tes événements : un nouveau type reçoit automatiquement une couleur.
export function couleursTypes(types) {
  const couleurs = {}
  let i = 0
  for (const t of types) {
    couleurs[t] = t === 'Réservations' ? COULEUR_RESERVATIONS : PALETTE[i++ % PALETTE.length]
  }
  return couleurs
}

// '2026-12-14' -> '14/12'
export const dateCourte = (iso) => {
  const [, mois, jour] = String(iso).slice(0, 10).split('-')
  return `${jour}/${mois}`
}

// Ancienneté d'une demande : « aujourd'hui », « hier », « depuis 3 jours »
export function depuis(dateIso) {
  const jours = Math.floor((Date.now() - new Date(dateIso).getTime()) / 86400000)
  if (jours <= 0) return "aujourd'hui"
  if (jours === 1) return 'hier'
  return `depuis ${jours} jours`
}

// « Aujourd'hui 14:00 », « Demain 08:30 », « Mardi 15/12 08:30 »
export function quand(date, debut) {
  const aujourdhuiIso = aujourdhui()
  if (date === aujourdhuiIso) return `Aujourd'hui ${debut}`
  if (date === ajouterJours(aujourdhuiIso, 1)) return `Demain ${debut}`
  return `${nomJour(date)} ${dateCourte(date)} ${debut}`
}