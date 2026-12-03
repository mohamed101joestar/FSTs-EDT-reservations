const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// Les dates circulent au format 'AAAA-MM-JJ'. On travaille à midi pour éviter les décalages d'heure d'été.
export const versDate = (iso) => new Date(`${iso}T12:00:00`)

export const versIso = (date) => {
  const a = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const j = String(date.getDate()).padStart(2, '0')
  return `${a}-${m}-${j}`
}

export const aujourdhui = () => versIso(new Date())

export const ajouterJours = (iso, n) => {
  const d = versDate(iso)
  d.setDate(d.getDate() + n)
  return versIso(d)
}

export const jourDeLaSemaine = (iso) => JOURS[versDate(iso).getDay()]

export const lundiDe = (iso) => {
  const d = versDate(iso)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return versIso(d)
}

export const premierDuMois = (iso) => `${iso.slice(0, 7)}-01`

export const dernierDuMois = (iso) => {
  const d = versDate(iso)
  return versIso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12))
}

export const borner = (iso, min, max) => (iso < min ? min : iso > max ? max : iso)

// Tous les jours affichés dans la vue Mois (semaines complètes, du lundi au samedi ou au dimanche)
export const joursDuMois = (iso, avecDimanche) => {
  const debut = lundiDe(premierDuMois(iso))
  const fin = ajouterJours(lundiDe(dernierDuMois(iso)), 6)
  const jours = []
  for (let j = debut; j <= fin; j = ajouterJours(j, 1)) {
    if (avecDimanche || jourDeLaSemaine(j) !== 'dimanche') jours.push(j)
  }
  return jours
}

// ---- Horaires ----
export const heure = (t) => String(t ?? '').slice(0, 5) // '08:30:00' -> '08:30'
export const cleHoraire = (debut, fin) => `${heure(debut)}-${heure(fin)}`

// ---- Libellés ----
export const nomJour = (iso) => majuscule(jourDeLaSemaine(iso))
export const jourCourt = (iso) =>
  versDate(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export const libelleJourComplet = (iso) =>
  majuscule(
    versDate(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  )

export const libelleSemaine = (debut, fin) =>
  `${versDate(debut).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${versDate(fin).toLocaleDateString(
    'fr-FR',
    { day: 'numeric', month: 'short', year: 'numeric' }
  )}`

export const libelleMois = (iso) =>
  majuscule(versDate(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))

// Une séance a lieu à une date si cette date est dans la période de l'EDT et si
// - son créneau est daté : c'est exactement cette date
// - son créneau est hebdomadaire : c'est le bon jour de la semaine
export const seanceALieu = (seance, iso, edt) => {
  if (iso < edt.date_debut || iso > edt.date_fin) return false
  if (seance.date_creneau) return seance.date_creneau === iso
  return seance.jour === jourDeLaSemaine(iso)
}