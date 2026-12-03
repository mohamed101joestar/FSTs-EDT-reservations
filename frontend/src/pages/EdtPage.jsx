import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarDays, Check, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, Card, Modal } from '../components/ui'
import EdtFormModal from '../components/edt/EdtFormModal'
import { formaterDate } from '../utils/dates'
import EdtCalendrier from '../components/edt/EdtCalendrier'

export default function EdtPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const estAdmin = user.role === 'admin'
  const navigate = useNavigate()

  const [edt, setEdt] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [modification, setModification] = useState(false)
  const [suppression, setSuppression] = useState(false)
  const [nbSeances, setNbSeances] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreurSuppression, setErreurSuppression] = useState('')
  const [message, setMessage] = useState('')

  // Le backend n'a pas de route « un seul EDT » : on prend la liste et on cherche le bon
  const charger = useCallback(async () => {
    try {
      const { data } = await api.get('/edts')
      setEdt(data.find((e) => String(e.id) === id) ?? null)
      setErreur('')
    } catch (err) {
      setErreur(err.response?.data?.message || "Impossible de charger l'emploi du temps.")
    } finally {
      setChargement(false)
    }
  }, [id])

  useEffect(() => {
    charger()
  }, [charger])

  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(''), 5000)
    return () => clearTimeout(minuteur)
  }, [message])

  const ouvrirSuppression = async () => {
    setErreurSuppression('')
    setNbSeances(null)
    setSuppression(true)
    try {
      const { data } = await api.get(`/edts/${id}/seances`)
      setNbSeances(data.length)
    } catch {
      setErreurSuppression("Impossible de compter les séances de cet EDT.")
    }
  }

  const supprimer = async () => {
    setErreurSuppression('')
    setEnCours(true)
    try {
      await api.delete(`/edts/${id}`)
      navigate('/edt', { replace: true, state: { message: 'EDT supprimé.' } })
    } catch (err) {
      setErreurSuppression(err.response?.data?.message || 'Impossible de contacter le serveur.')
      setEnCours(false)
    }
  }

  const apresModification = (texte) => {
    setModification(false)
    setMessage(texte)
    charger()
  }

  if (chargement) return <p className="py-10 text-center text-slate-500">Chargement…</p>

  if (erreur) {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
      >
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{erreur}</span>
      </div>
    )
  }

  if (!edt) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="font-semibold text-slate-800">Cet emploi du temps n'existe pas ou a été supprimé.</p>
        <Link to="/edt" className="mt-3 inline-flex items-center gap-1 text-sm text-brand-600 hover:underline">
          <ArrowLeft className="h-4 w-4" /> Retour aux emplois du temps
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          <Check className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      <section className="flex flex-wrap items-start gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="min-w-0 flex-1">
          <Link to="/edt" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-600">
            <ArrowLeft className="h-4 w-4" /> Retour aux emplois du temps
          </Link>
          <h1 className="mt-2 text-xl font-bold text-slate-900">{edt.titre}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <Badge variant="info">{edt.nom_filiere}</Badge>
            <span>{edt.annee_universitaire}</span>
            <span aria-hidden="true">·</span>
            <span>Semestre {edt.semestre}</span>
            <span aria-hidden="true">·</span>
            <span>
              du {formaterDate(edt.date_debut)} au {formaterDate(edt.date_fin)}
            </span>
          </div>
        </div>

        {estAdmin && (
          <div className="flex gap-2">
            <Button variant="secondary" icon={Pencil} onClick={() => setModification(true)}>
              Modifier l'EDT
            </Button>
            <Button
              variant="secondary"
              icon={Trash2}
              onClick={ouvrirSuppression}
              className="border-red-300 text-red-600 hover:bg-red-50"
            >
              Supprimer l'EDT
            </Button>
          </div>
        )}
      </section>

      <EdtCalendrier key={`${edt.id}-${edt.date_debut}-${edt.date_fin}`} edt={edt} />

      {modification && (
        <EdtFormModal edt={edt} onFermer={() => setModification(false)} onTermine={apresModification} />
      )}

      <Modal
        ouvert={suppression}
        onFermer={() => !enCours && setSuppression(false)}
        titre="Supprimer l'EDT"
        pied={
          <>
            <Button variant="secondary" onClick={() => setSuppression(false)} disabled={enCours}>
              Annuler
            </Button>
            <Button variant="danger" onClick={supprimer} loading={enCours} disabled={nbSeances === null}>
              Oui, supprimer
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {erreurSuppression && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{erreurSuppression}</span>
            </div>
          )}
          <p className="text-slate-700">Supprimer définitivement l'EDT « {edt.titre} » ?</p>
          {nbSeances === null ? (
            !erreurSuppression && <p className="text-sm text-slate-500">Vérification des séances…</p>
          ) : (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {nbSeances === 0
                ? "Cet EDT n'a aucune séance."
                : `Ses ${nbSeances} séance${nbSeances > 1 ? 's' : ''} ser${nbSeances > 1 ? 'ont' : 'a'} supprimée${nbSeances > 1 ? 's' : ''} avec lui.`}{' '}
              Cette action est irréversible.
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}