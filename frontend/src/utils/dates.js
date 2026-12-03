// 'AAAA-MM-JJ' -> 'JJ/MM/AAAA'
export const formaterDate = (date) => {
  if (!date) return ''
  const [annee, mois, jour] = String(date).slice(0, 10).split('-')
  return `${jour}/${mois}/${annee}`
}

// L'année universitaire commence en septembre
const anneeDeDebut = () => {
  const maintenant = new Date()
  return maintenant.getMonth() >= 8 ? maintenant.getFullYear() : maintenant.getFullYear() - 1
}

export const anneeUniversitaireCourante = () => {
  const a = anneeDeDebut()
  return `${a}-${a + 1}`
}

// Année précédente, courante et suivante (+ la valeur d'un EDT existant si elle est en dehors)
export const anneesUniversitaires = (valeurExistante) => {
  const a = anneeDeDebut()
  const liste = [a - 1, a, a + 1].map((x) => `${x}-${x + 1}`)
  if (valeurExistante && !liste.includes(valeurExistante)) liste.push(valeurExistante)
  return liste.sort()
}