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