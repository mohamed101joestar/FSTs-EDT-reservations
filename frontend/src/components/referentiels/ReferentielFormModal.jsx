import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { Button, Input, Modal, Select } from '../ui'
import { libelleOption } from '../../utils/texte'

const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1)

// element = null : création
export default function ReferentielFormModal({ config, element, onFermer, onTermine }) {
  const creation = !element
  // Élément qui ne se modifie pas (ex. créneaux) : la fiche n'offre que Supprimer et Fermer
  const sansModification = config.modification === false && !creation
  const accord = config.feminin ? 'e' : ''
  const article = config.article ?? (config.feminin ? 'la ' : 'le ')

  const [valeurs, setValeurs] = useState(() =>
    Object.fromEntries(
      config.champs.map((c) => {
        let v = element ? String(element[c.nom] ?? '') : ''
        if (c.type === 'time') v = v.slice(0, 5) // "08:30:00" -> "08:30"
        return [c.nom, v]
      })
    )
  )
  const [options, setOptions] = useState({})
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [confirmation, setConfirmation] = useState(false)

  // Charge les listes déroulantes alimentées par l'API (ex. les niveaux pour une filière)
  useEffect(() => {
    let annule = false
    config.champs
      .filter((c) => c.source)
      .forEach((c) => {
        api
          .get(c.source.url)
          .then(({ data }) => {
            if (!annule) setOptions((o) => ({ ...o, [c.nom]: data }))
          })
          .catch(() => {
            if (!annule) setErreur(`Impossible de charger la liste « ${c.label} ».`)
          })
      })
    return () => {
      annule = true
    }
  }, [config])

  const verrouille = confirmation || enCours
  const changer = (nom, valeur) =>
    setValeurs((v) => {
      const suivant = { ...v, [nom]: valeur }
      const d = config.deduire
      if (d && nom === d.source && valeur) suivant[d.cible] = d.calcul(valeur)
      return suivant
    })
  const estEnvoye = (c) => creation || c.modifiable !== false

  const verifier = () => {
    const nouvelles = {}
    for (const c of config.champs) {
      if (!estEnvoye(c)) continue
      const v = valeurs[c.nom]
      if (c.facultatif && !v) continue
      if (c.type === 'number') {
        const n = Number(v)
        if (!Number.isInteger(n) || n <= 0) nouvelles[c.nom] = 'Saisissez un nombre entier supérieur à 0.'
      } else if (c.source || c.options) {
        if (!v) nouvelles[c.nom] = 'Faites un choix.'
      } else if (!v.trim()) {
        nouvelles[c.nom] = 'Ce champ est obligatoire.'
      }
    }
    // Règles propres à l'élément (ex. heure de fin après heure de début)
    return { ...(config.verifier?.(valeurs) ?? {}), ...nouvelles }
  }

  const enregistrer = async (e) => {
    e.preventDefault()
    if (confirmation || sansModification) return
    setErreur('')

    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const corps = {}
    for (const c of config.champs) {
      if (!estEnvoye(c)) continue
      const v = valeurs[c.nom]
      if (c.facultatif && !v) corps[c.nom] = null
      else corps[c.nom] = c.type === 'number' || c.source ? Number(v) : v.trim()
    }

    setEnCours(true)
    try {
      if (creation) {
        await api.post(config.url, corps)
      } else {
        await api.put(`${config.url}/${element.id}`, corps)
      }
      onTermine(`${majuscule(config.nom)} ${creation ? 'créé' : 'modifié'}${accord}.`)
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  const supprimer = async () => {
    setErreur('')
    setEnCours(true)
    try {
      await api.delete(`${config.url}/${element.id}`)
      onTermine(`${majuscule(config.nom)} supprimé${accord}.`)
    } catch (err) {
      // Par exemple : élément encore utilisé ailleurs (message renvoyé par l'API)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
      setConfirmation(false)
    } finally {
      setEnCours(false)
    }
  }

  const boutonSupprimer = (
    <Button
      variant="danger"
      className="mr-auto"
      onClick={() => setConfirmation(true)}
      disabled={enCours}
    >
      Supprimer
    </Button>
  )

  let pied
  if (confirmation) {
    pied = (
      <>
        <Button variant="secondary" onClick={() => setConfirmation(false)} disabled={enCours}>
          Annuler
        </Button>
        <Button variant="danger" onClick={supprimer} loading={enCours}>
          Oui, supprimer
        </Button>
      </>
    )
  } else if (sansModification) {
    pied = (
      <>
        {boutonSupprimer}
        <Button variant="secondary" onClick={onFermer} disabled={enCours}>
          Fermer
        </Button>
      </>
    )
  } else {
    pied = (
      <>
        {!creation && boutonSupprimer}
        <Button variant="secondary" onClick={onFermer} disabled={enCours}>
          Annuler
        </Button>
        <Button type="submit" form="form-referentiel" loading={enCours}>
          {creation ? 'Créer' : 'Modifier'}
        </Button>
      </>
    )
  }

  return (
    <Modal
      ouvert
      onFermer={onFermer}
      titre={creation ? config.titreCreation : config.titreModification}
      pied={pied}
    >
      <form id="form-referentiel" onSubmit={enregistrer} noValidate className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        {confirmation && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            Supprimer définitivement {article}
            {config.nom} « {config.nomAffiche(element)} » ?
          </div>
        )}

        {config.champs.map((c) => {
          const deduit =
            config.deduire?.cible === c.nom && Boolean(valeurs[config.deduire.source])
          const desactive = verrouille || !estEnvoye(c) || sansModification || deduit
          const texteAide = deduit
            ? config.deduire.aide
            : c.aide && (c.aideToujours || !estEnvoye(c))
              ? c.aide
              : null
          const aide = texteAide ? <p className="mt-1 text-xs text-slate-500">{texteAide}</p> : null

          if (c.source || c.options) {
            return (
              <div key={c.nom}>
                <Select
                  label={c.label}
                  value={valeurs[c.nom]}
                  onChange={(e) => changer(c.nom, e.target.value)}
                  disabled={desactive}
                  error={erreurs[c.nom]}
                >
                  <option value="">Choisir…</option>
                  {c.options
                    ? c.options.map((o) => (
                        <option key={o.valeur} value={o.valeur}>
                          {o.libelle}
                        </option>
                      ))
                    : (options[c.nom] ?? []).map((o) => (
                        <option key={o[c.source.valeur]} value={o[c.source.valeur]}>
                          {libelleOption(c.source, o)}
                        </option>
                      ))}
                </Select>
                {aide}
              </div>
            )
          }

          const type = c.type ?? 'text'
          const nombre = type === 'number'
          return (
            <div key={c.nom}>
              <Input
                label={c.label}
                type={type}
                min={nombre ? '1' : undefined}
                step={nombre ? '1' : undefined}
                maxLength={type === 'text' ? c.maxLength : undefined}
                value={valeurs[c.nom]}
                onChange={(e) => changer(c.nom, e.target.value)}
                disabled={desactive}
                error={erreurs[c.nom]}
              />
              {aide}
            </div>
          )
        })}
      </form>
    </Modal>
  )
}