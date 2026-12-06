export const entitesHistorique = [
  { valeur: 'salle', libelle: 'Salle' },
  { valeur: 'equipement', libelle: 'Équipement' },
  { valeur: 'niveau', libelle: 'Niveau' },
  { valeur: 'filiere', libelle: 'Filière' },
  { valeur: 'groupe', libelle: 'Groupe' },
  { valeur: 'module', libelle: 'Module' },
  { valeur: 'creneau', libelle: 'Créneau' },
  { valeur: 'evenement', libelle: 'Événement' },
  { valeur: 'edt', libelle: 'EDT' },
  { valeur: 'seance', libelle: 'Séance' },
  { valeur: 'reservation', libelle: 'Réservation' },
  { valeur: 'demande_changement', libelle: 'Demande de changement' },
  { valeur: 'utilisateur', libelle: 'Compte' },
]

export const libelleEntite = (valeur) =>
  entitesHistorique.find((e) => e.valeur === valeur)?.libelle ?? valeur

// Actions qui ont un libellé propre
const actionsConnues = {
  'utilisateur.connexion': 'Connexion',
  'utilisateur.echec_connexion': 'Échec de connexion',
  'utilisateur.connexion_refusee': 'Connexion refusée (compte désactivé)',
  'utilisateur.inscrit': 'Inscription',
  'utilisateur.cree': 'Compte créé',
  'utilisateur.modifie': 'Compte modifié',
  'utilisateur.role_modifie': 'Rôle modifié',
  'utilisateur.desactive': 'Compte désactivé',
  'utilisateur.reactive': 'Compte réactivé',
  'utilisateur.mot_de_passe_reinitialise': 'Mot de passe réinitialisé',
  'reservation.demandee': 'Réservation demandée',
  'reservation.confirmee': 'Réservation confirmée',
  'reservation.rejetee': 'Réservation rejetée',
  'reservation.reaffectee': 'Réservation réaffectée',
  'reservation.annulee': 'Réservation annulée',
  'reservation.refusee_auto': 'Réservation refusée automatiquement',
  'reservation.creee_par_admin': "Réservation créée par l'admin",
  'demande_changement.creee': 'Demande de changement envoyée',
  'demande_changement.creee_par_admin': "Changement créé par l'admin",
  'demande_changement.acceptee': 'Demande de changement acceptée',
  'demande_changement.refusee': 'Demande de changement refusée',
  'demande_changement.reaffectee': 'Demande de changement réaffectée',
  'demande_changement.refusee_auto': 'Demande de changement refusée automatiquement',
}

const verbes = {
  cree: 'créé',
  creee: 'créée',
  modifie: 'modifié',
  modifiee: 'modifiée',
  supprime: 'supprimé',
  supprimee: 'supprimée',
}

// "salle.modifiee" -> "Salle modifiée" ; un code inconnu est affiché tel quel
export function libelleAction(action, entite) {
  if (actionsConnues[action]) return actionsConnues[action]
  const verbe = verbes[action.split('.')[1]]
  return verbe ? `${libelleEntite(entite)} ${verbe}` : action
}

export const dateHeure = (valeur) =>
  new Date(valeur).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })