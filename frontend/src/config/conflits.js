export const typesConflit = [
  { valeur: 'salle', libelle: 'Salle' },
  { valeur: 'enseignant', libelle: 'Enseignant' },
  { valeur: 'groupe', libelle: 'Groupe' },
]

export const libelleTypeConflit = (valeur) =>
  typesConflit.find((t) => t.valeur === valeur)?.libelle ?? (valeur === 'capacite' ? 'Capacité' : valeur)

export const etatsConflit = [
  { valeur: 'ouvert', libelle: 'Ouvert', variant: 'warning' },
  { valeur: 'resolu', libelle: 'Résolu', variant: 'success' },
]

export const infosEtatConflit = (valeur) =>
  etatsConflit.find((e) => e.valeur === valeur) ?? { libelle: valeur, variant: 'neutral' }

// Prévient le menu pour que la pastille du nombre de conflits se mette à jour tout de suite
export const prevenirConflits = () => window.dispatchEvent(new Event('conflits-changed'))