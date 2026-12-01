export const niveaux = {
  cle: 'niveaux',
  url: '/niveaux',
  nom: 'niveau',
  nomPluriel: 'niveaux',
  feminin: false,
  libelleBouton: 'Nouveau niveau',
  titreCreation: 'Nouveau niveau',
  titreModification: 'Modifier le niveau',
  messageVide: 'Aucun niveau enregistré.',
  champs: [
    { nom: 'libelle', label: 'Libellé', maxLength: 50 },
    { nom: 'code_niveau', label: 'Code (ex. L3)', maxLength: 10 },
  ],
  colonnes: [
    { cle: 'libelle', titre: 'Libellé' },
    { cle: 'code_niveau', titre: 'Code' },
  ],
  recherche: ['libelle', 'code_niveau'],
  nomAffiche: (n) => n.libelle,
}

export const modules = {
  cle: 'modules',
  url: '/modules',
  nom: 'module',
  nomPluriel: 'modules',
  feminin: false,
  libelleBouton: 'Nouveau module',
  titreCreation: 'Nouveau module',
  titreModification: 'Modifier le module',
  messageVide: 'Aucun module enregistré.',
  champs: [
    { nom: 'nom_module', label: 'Nom du module', maxLength: 100 },
    { nom: 'code_module', label: 'Code (ex. ALGO)', maxLength: 10 },
  ],
  colonnes: [
    { cle: 'nom_module', titre: 'Nom' },
    { cle: 'code_module', titre: 'Code' },
  ],
  recherche: ['nom_module', 'code_module'],
  nomAffiche: (m) => m.nom_module,
}

export const filieres = {
  cle: 'filieres',
  url: '/filieres',
  nom: 'filière',
  nomPluriel: 'filières',
  feminin: true,
  libelleBouton: 'Nouvelle filière',
  titreCreation: 'Nouvelle filière',
  titreModification: 'Modifier la filière',
  messageVide: 'Aucune filière enregistrée.',
  champs: [
    { nom: 'nom_filiere', label: 'Nom de la filière', maxLength: 100 },
    { nom: 'code_filiere', label: 'Code (ex. GI)', maxLength: 10 },
    {
      nom: 'niveau_id',
      label: 'Niveau',
      source: { url: '/niveaux', valeur: 'id', libelle: 'libelle' },
    },
  ],
  colonnes: [
    { cle: 'nom_filiere', titre: 'Nom' },
    { cle: 'code_filiere', titre: 'Code' },
    { cle: 'niveau_libelle', titre: 'Niveau' },
  ],
  recherche: ['nom_filiere', 'code_filiere'],
  filtres: [
    {
      nom: 'niveau',
      champ: 'niveau_id',
      placeholder: 'Tous les niveaux',
      source: { url: '/niveaux', valeur: 'id', libelle: 'libelle' },
    },
  ],
  nomAffiche: (f) => f.nom_filiere,
}

export const groupes = {
  cle: 'groupes',
  url: '/groupes',
  nom: 'groupe',
  nomPluriel: 'groupes',
  feminin: false,
  libelleBouton: 'Nouveau groupe',
  titreCreation: 'Nouveau groupe',
  titreModification: 'Modifier le groupe',
  messageVide: 'Aucun groupe enregistré.',
  champs: [
    {
      nom: 'filiere_id',
      label: 'Filière',
      modifiable: false,
      aide: "La filière d'un groupe ne peut pas être modifiée. Pour le déplacer, supprimez-le et recréez-le.",
      source: {
        url: '/filieres',
        valeur: 'id',
        libelle: (f) => `${f.nom_filiere} (${f.niveau_libelle})`,
      },
    },
    { nom: 'nom_groupe', label: 'Nom du groupe', maxLength: 50 },
    { nom: 'effectif', label: 'Effectif (étudiants)', type: 'number' },
  ],
  colonnes: [
    { cle: 'nom_groupe', titre: 'Nom' },
    { cle: 'nom_filiere', titre: 'Filière' },
    { cle: 'effectif', titre: 'Effectif' },
  ],
  recherche: ['nom_groupe', 'nom_filiere'],
  filtres: [
    {
      nom: 'filiere',
      champ: 'filiere_id',
      placeholder: 'Toutes les filières',
      source: {
        url: '/filieres',
        valeur: 'id',
        libelle: (f) => `${f.nom_filiere} (${f.niveau_libelle})`,
      },
    },
  ],
  nomAffiche: (g) => `${g.nom_groupe} (${g.nom_filiere})`,
}

export const evenements = {
  cle: 'evenements',
  url: '/evenements',
  nom: 'événement',
  nomPluriel: 'événements',
  feminin: false,
  article: "l'",
  libelleBouton: 'Nouvel événement',
  titreCreation: 'Nouvel événement',
  titreModification: "Modifier l'événement",
  messageVide: 'Aucun événement enregistré.',
  champs: [{ nom: 'libelle', label: 'Libellé (ex. Cours, TD, TP, Examen)', maxLength: 50 }],
  colonnes: [{ cle: 'libelle', titre: 'Libellé' }],
  recherche: ['libelle'],
  nomAffiche: (e) => e.libelle,
}

// ---- Créneaux ----

export const joursSemaine = [
  { valeur: 'lundi', libelle: 'Lundi' },
  { valeur: 'mardi', libelle: 'Mardi' },
  { valeur: 'mercredi', libelle: 'Mercredi' },
  { valeur: 'jeudi', libelle: 'Jeudi' },
  { valeur: 'vendredi', libelle: 'Vendredi' },
  { valeur: 'samedi', libelle: 'Samedi' },
  { valeur: 'dimanche', libelle: 'Dimanche' },
]

const ordreJour = (jour) => joursSemaine.findIndex((j) => j.valeur === jour)
const libelleJour = (jour) => joursSemaine.find((j) => j.valeur === jour)?.libelle ?? jour
const heure = (t) => String(t ?? '').slice(0, 5) // "08:30:00" -> "08:30"
const formaterDate = (d) => {
  const [annee, mois, jour] = d.split('-')
  return `${jour}/${mois}/${annee}`
}

const jourDepuisDate = (date) => {
  const noms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
  return noms[new Date(`${date}T12:00:00`).getDay()]
}

export const creneaux = {
  cle: 'creneaux',
  url: '/creneaux',
  nom: 'créneau',
  nomPluriel: 'créneaux',
  feminin: false,
  modification: false,
    deduire: {
    source: 'date_creneau',
    cible: 'jour',
    calcul: jourDepuisDate,
    aide: 'Jour déduit de la date choisie.',
  }, // un créneau ne se modifie pas : on le supprime et on le recrée
  libelleBouton: 'Nouveau créneau',
  titreCreation: 'Nouveau créneau',
  titreModification: 'Détail du créneau',
  messageVide: 'Aucun créneau enregistré.',
  champs: [
    { nom: 'jour', label: 'Jour', options: joursSemaine },
    { nom: 'heure_debut', label: 'Heure de début', type: 'time' },
    { nom: 'heure_fin', label: 'Heure de fin', type: 'time' },
    {
      nom: 'date_creneau',
      label: 'Date précise (facultatif)',
      type: 'date',
      facultatif: true,
      aide: 'Laissez vide pour un créneau qui revient chaque semaine.',
      aideToujours: true,
    },
  ],
  colonnes: [
    { cle: 'jour', titre: 'Jour', valeur: (c) => libelleJour(c.jour) },
    { cle: 'heure_debut', titre: 'Début', valeur: (c) => heure(c.heure_debut) },
    { cle: 'heure_fin', titre: 'Fin', valeur: (c) => heure(c.heure_fin) },
    {
      cle: 'date_creneau',
      titre: 'Récurrence',
      valeur: (c) => (c.date_creneau ? formaterDate(c.date_creneau) : 'Chaque semaine'),
    },
  ],
  recherche: ['jour', 'heure_debut', 'heure_fin'],
  filtres: [{ nom: 'jour', champ: 'jour', placeholder: 'Tous les jours', options: joursSemaine }],
  // Ordre de la semaine (lundi d'abord), puis heure de début
  tri: (a, b) =>
    ordreJour(a.jour) - ordreJour(b.jour) ||
    a.heure_debut.localeCompare(b.heure_debut) ||
    (a.date_creneau ?? '').localeCompare(b.date_creneau ?? ''),
  verifier: (v) =>
    v.heure_debut && v.heure_fin && v.heure_fin <= v.heure_debut
      ? { heure_fin: "L'heure de fin doit être après l'heure de début." }
      : {},
  nomAffiche: (c) => `${libelleJour(c.jour)} ${heure(c.heure_debut)}–${heure(c.heure_fin)}`,
}