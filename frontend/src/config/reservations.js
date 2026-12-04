export const statutsReservation = [
  { valeur: 'en_attente', libelle: 'En attente', variant: 'warning' },
  { valeur: 'confirmee', libelle: 'Confirmée', variant: 'success' },
  { valeur: 'rejetee', libelle: 'Rejetée', variant: 'danger' },
  { valeur: 'annulee', libelle: 'Annulée', variant: 'neutral' },
]

export const infosStatut = (valeur) =>
  statutsReservation.find((s) => s.valeur === valeur) ?? { libelle: valeur, variant: 'neutral' }

// Les demandes à traiter d'abord
export const ordreStatut = { en_attente: 0, confirmee: 1, rejetee: 2, annulee: 3 }

// Message de fin d'opération : signale les demandes concurrentes refusées automatiquement
export function messageAvecRefus(texte, refusees) {
  const nb = refusees?.length ?? 0
  if (nb === 0) return { texte, niveau: 'succes' }
  return {
    texte: `${texte} ${nb} demande${nb > 1 ? 's' : ''} concurrente${nb > 1 ? 's' : ''} refusée${nb > 1 ? 's' : ''} automatiquement.`,
    niveau: 'avertissement',
  }
}