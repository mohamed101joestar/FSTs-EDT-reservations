import { useEffect, useState } from 'react'
import api from '../api/client'

export default function useStatistiques(url) {
  const [donnees, setDonnees] = useState(null)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    let annule = false
    api
      .get(url)
      .then(({ data }) => {
        if (!annule) setDonnees(data)
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger le tableau de bord.')
      })
    return () => {
      annule = true
    }
  }, [url])

  return { donnees, erreur }
}