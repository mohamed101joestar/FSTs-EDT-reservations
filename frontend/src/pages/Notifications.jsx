import { useEffect, useState } from 'react'
import { CheckCheck, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { Button } from '../components/ui'
import { dateHeure } from '../config/historique'

const PAR_PAGE = 30

// Prévient l'en-tête pour que la pastille de la cloche se mette à jour tout de suite
const prevenirEntete = () => window.dispatchEvent(new Event('notifications-changed'))

export default function Notifications() {
  const [filtre, setFiltre] = useState('toutes') // 'toutes' | 'non_lues'
  const [items, setItems] = useState([])
  const [fini, setFini] = useState(false)
  const [nonLues, setNonLues] = useState(0)
  const [chargement, setChargement] = useState(true)
  const [plus, setPlus] = useState(false)
  const [erreur, setErreur] = useState('')
  const [version, setVersion] = useState(0)

  const parametres = (offset) => ({
    limit: PAR_PAGE,
    offset,
    ...(filtre === 'non_lues' ? { non_lues: 'true' } : {}),
  })

  useEffect(() => {
    let annule = false
    Promise.all([api.get('/notifications', { params: parametres(0) }), api.get('/notifications/non-lues')])
      .then(([liste, compte]) => {
        if (annule) return
        setItems(liste.data)
        setFini(liste.data.length < PAR_PAGE)
        setNonLues(compte.data.non_lues)
        setErreur('')
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les notifications.')
      })
      .finally(() => {
        if (!annule) setChargement(false)
      })
    return () => {
      annule = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtre, version])

  const changerFiltre = (valeur) => {
    if (valeur === filtre) return
    setChargement(true)
    setFiltre(valeur)
  }

  const chargerPlus = async () => {
    setPlus(true)
    try {
      const { data } = await api.get('/notifications', { params: parametres(items.length) })
      setItems((precedentes) => [...precedentes, ...data])
      setFini(data.length < PAR_PAGE)
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de charger la suite.')
    } finally {
      setPlus(false)
    }
  }

  // Un clic sur une notification non lue la marque comme lue
  const lire = async (n) => {
    if (n.est_lu) return
    try {
      await api.put(`/notifications/${n.id}/lue`)
      setNonLues((c) => Math.max(0, c - 1))
      // Dans « Non lues », elle sort de la liste (ce qui garde la pagination juste)
      setItems((precedentes) =>
        filtre === 'non_lues'
          ? precedentes.filter((x) => x.id !== n.id)
          : precedentes.map((x) => (x.id === n.id ? { ...x, est_lu: true } : x))
      )
      prevenirEntete()
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de marquer cette notification comme lue.')
    }
  }

  const toutLire = async () => {
    try {
      await api.put('/notifications/lues')
      prevenirEntete()
      setVersion((v) => v + 1)
    } catch (err) {
      setErreur(err.response?.data?.message || 'Impossible de marquer les notifications comme lues.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white">
          {[
            { cle: 'toutes', libelle: 'Toutes' },
            { cle: 'non_lues', libelle: 'Non lues' },
          ].map((f) => (
            <button
              key={f.cle}
              onClick={() => changerFiltre(f.cle)}
              aria-pressed={filtre === f.cle}
              className={`px-4 py-2 text-sm font-medium ${
                filtre === f.cle ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.libelle}
              {f.cle === 'non_lues' && nonLues > 0 && ` (${nonLues})`}
            </button>
          ))}
        </div>

        <Button variant="secondary" icon={CheckCheck} onClick={toutLire} disabled={nonLues === 0} className="sm:ml-auto">
          Tout marquer comme lu
        </Button>
      </div>

      {erreur && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{erreur}</span>
        </div>
      )}

      {chargement ? (
        <p className="py-10 text-center text-slate-500">Chargement des notifications…</p>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="font-semibold text-slate-800">
            {filtre === 'non_lues' ? 'Aucune notification non lue.' : "Vous n'avez aucune notification."}
          </p>
          <p className="mt-1 text-sm text-slate-500">Les changements qui vous concernent apparaîtront ici.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {items.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => lire(n)}
                className={`flex w-full items-start gap-3 px-4 py-3.5 text-left ${
                  n.est_lu ? 'cursor-default' : 'bg-brand-50/60 hover:bg-brand-50'
                }`}
              >
                <span
                  aria-label={n.est_lu ? 'Lue' : 'Non lue'}
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.est_lu ? 'bg-transparent' : 'bg-brand-600'}`}
                />
                <span className="flex-1">
                  <span className={`block text-sm ${n.est_lu ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>
                    {n.message}
                  </span>
                  <span className="mt-0.5 block text-xs text-slate-500">{dateHeure(n.date_creation)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!chargement && items.length > 0 && !fini && (
        <div className="text-center">
          <Button variant="secondary" onClick={chargerPlus} loading={plus}>
            Charger plus
          </Button>
        </div>
      )}
    </div>
  )
}