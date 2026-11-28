export const typesSalle = [
  { valeur: 'amphi', libelle: 'Amphithéâtre' },
  { valeur: 'salle_td', libelle: 'Salle TD' },
  { valeur: 'salle_tp', libelle: 'Salle TP' },
  { valeur: 'laboratoire', libelle: 'Laboratoire' },
]

export const etatsSalle = [
  { valeur: 'disponible', libelle: 'Disponible', variant: 'success' },
  { valeur: 'en_maintenance', libelle: 'En maintenance', variant: 'warning' },
  { valeur: 'indisponible', libelle: 'Indisponible', variant: 'danger' },
]

export const libelleType = (valeur) =>
  typesSalle.find((t) => t.valeur === valeur)?.libelle ?? valeur

export const infosEtat = (valeur) =>
  etatsSalle.find((e) => e.valeur === valeur) ?? { libelle: valeur, variant: 'neutral' }