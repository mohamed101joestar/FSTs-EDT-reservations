import { useEffect, useState } from 'react'
import { TriangleAlert } from 'lucide-react'
import api from '../../api/client'
import { Button, Input, Modal, Select } from '../ui'
import { libelleOption } from '../../utils/texte'

const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1)

// element = null : création
export default function ReferentielFormModal({ config, element, onFermer, onTermine }) {
  const creation = !element
  const accord = config.feminin ? 'e' : ''

  const [valeurs, setValeurs] = useState(() =>
    Object.fromEntries(
      config.champs.map((c) => [c.nom, element ? String(element[c.nom] ?? '') : ''])
    )
  )
  const [options, setOptions] = useState({})
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [confirmation, setConfirmation] = useState(false)

  // Charge les listes déroulantes (ex. les niveaux pour une filière)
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
  const changer = (nom, valeur) => setValeurs((v) => ({ ...v, [nom]: valeur }))
  const estEnvoye = (c) => creation || c.modifiable !== false

  const verifier = () => {
    const nouvelles = {}
    for (const c of config.champs) {
      if (!estEnvoye(c)) continue
      const v = valeurs[c.nom]
      if (c.type === 'number') {
        const n = Number(v)
        if (!Number.isInteger(n) || n <= 0) nouvelles[c.nom] = 'Saisissez un nombre entier supérieur à 0.'
      } else if (c.source) {
        if (!v) nouvelles[c.nom] = 'Faites un choix.'
      } else if (!v.trim()) {
        nouvelles[c.nom] = 'Ce champ est obligatoire.'
      }
    }
    return nouvelles
  }

  const enregistrer = async (e) => {
    e.preventDefault()
    if (confirmation) return
    setErreur('')

    const nouvelles = verifier()
    setErreurs(nouvelles)
    if (Object.keys(nouvelles).length > 0) return

    const corps = {}
    for (const c of config.champs) {
      if (!estEnvoye(c)) continue
      corps[c.nom] = c.type === 'number' || c.source ? Number(valeurs[c.nom]) : valeurs[c.nom].trim()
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

  const pied = confirmation ? (
    <>
      <Button variant="secondary" onClick={() => setConfirmation(false)} disabled={enCours}>
        Annuler
      </Button>
      <Button variant="danger" onClick={supprimer} loading={enCours}>
        Oui, supprimer
      </Button>
    </>
  ) : (
    <>
      {!creation && (
        <Button
          variant="danger"
          className="mr-auto"
          onClick={() => setConfirmation(true)}
          disabled={enCours}
        >
          Supprimer
        </Button>
      )}
      <Button variant="secondary" onClick={onFermer} disabled={enCours}>
        Annuler
      </Button>
      <Button type="submit" form="form-referentiel" loading={enCours}>
        {creation ? 'Créer' : 'Modifier'}
      </Button>
    </>
  )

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
            Supprimer définitivement {config.feminin ? 'la' : 'le'} {config.nom} «{' '}
            {config.nomAffiche(element)} » ?
          </div>
        )}

        {config.champs.map((c) => {
          const desactive = verrouille || !estEnvoye(c)

          if (c.source) {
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
                  {(options[c.nom] ?? []).map((o) => (
                    <option key={o[c.source.valeur]} value={o[c.source.valeur]}>
                      {libelleOption(c.source, o)}
                    </option>
                  ))}
                </Select>
                {!estEnvoye(c) && c.aide && (
                  <p className="mt-1 text-xs text-slate-500">{c.aide}</p>
                )}
              </div>
            )
          }

          const nombre = c.type === 'number'
          return (
            <Input
              key={c.nom}
              label={c.label}
              type={nombre ? 'number' : 'text'}
              min={nombre ? '1' : undefined}
              step={nombre ? '1' : undefined}
              maxLength={nombre ? undefined : c.maxLength}
              value={valeurs[c.nom]}
              onChange={(e) => changer(c.nom, e.target.value)}
              disabled={desactive}
              error={erreurs[c.nom]}
            />
          )
        })}
      </form>
    </Modal>
  )
}