import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Search, TriangleAlert, UserPlus } from 'lucide-react'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Badge, Button, Select, Table } from '../components/ui'
import UtilisateurFormModal from '../components/utilisateurs/UtilisateurFormModal'
import { libellesRoles } from '../config/menu'

const PAR_PAGE = 20

export default function Utilisateurs() {
  const { user } = useAuth()

  // La recherche vit dans l'URL (?q=...), ce qui permet à la recherche globale de pré-filtrer
  const [params, setParams] = useSearchParams()
  const recherche = params.get('q') ?? ''
  const changerRecherche = (valeur) => setParams(valeur ? { q: valeur } : {}, { replace: true })

  const [terme, setTerme] = useState(recherche.trim())
  const [role, setRole] = useState('')
  const [etat, setEtat] = useState('')
  const [page, setPage] = useState(0)
  const [rechargement, setRechargement] = useState(0)

  const [donnees, setDonnees] = useState({ total: 0, resultats: [] })
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [selection, setSelection] = useState(null) // null | 'nouveau' | un compte
  const [message, setMessage] = useState(null) // { texte, niveau }

  // La recherche part au serveur 300 ms après la dernière frappe
  useEffect(() => {
    const minuteur = setTimeout(() => {
      setTerme(recherche.trim())
      setPage(0)
    }, 300)
    return () => clearTimeout(minuteur)
  }, [recherche])

  useEffect(() => {
    let annule = false
    const requete = { limit: PAR_PAGE, offset: page * PAR_PAGE }
    if (terme) requete.recherche = terme
    if (role) requete.role = role
    if (etat) requete.actif = etat === 'actif' ? 'true' : 'false'

    api
      .get('/utilisateurs', { params: requete })
      .then(({ data }) => {
        if (annule) return
        setDonnees(data)
        setErreur('')
      })
      .catch((err) => {
        if (!annule) setErreur(err.response?.data?.message || 'Impossible de charger les comptes.')
      })
      .finally(() => {
        if (!annule) setChargement(false)
      })
    return () => {
      annule = true
    }
  }, [terme, role, etat, page, rechargement])

  // Le message de confirmation disparaît tout seul
  useEffect(() => {
    if (!message) return
    const minuteur = setTimeout(() => setMessage(null), 8000)
    return () => clearTimeout(minuteur)
  }, [message])

  const apresEnregistrement = (texte, niveau = 'succes') => {
    setSelection(null)
    setMessage({ texte, niveau })
    setRechargement((n) => n + 1)
  }

  const colonnes = [
    {
      cle: 'nom',
      titre: 'Nom',
      rendu: (u) => (
        <span className="flex items-center gap-2">
          <span className="font-medium text-slate-900">
            {u.prenom} {u.nom}
          </span>
          {u.id === user.id && <Badge variant="info">Vous</Badge>}
        </span>
      ),
    },
    { cle: 'email', titre: 'Email' },
    {
      cle: 'role',
      titre: 'Rôle',
      rendu: (u) => (
        <Badge variant={u.role === 'admin' ? 'warning' : 'info'}>{libellesRoles[u.role] ?? u.role}</Badge>
      ),
    },
    {
      cle: 'actif',
      titre: 'État',
      rendu: (u) => <Badge variant={u.actif ? 'success' : 'neutral'}>{u.actif ? 'Actif' : 'Désactivé'}</Badge>,
    },
  ]

  const { total, resultats } = donnees
  const debut = total === 0 ? 0 : page * PAR_PAGE + 1
  const fin = Math.min((page + 1) * PAR_PAGE, total)
  const derniere = page + 1 >= Math.ceil(total / PAR_PAGE)

  return (
    <div className="space-y-5">
      {message && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
            message.niveau === 'succes'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          {message.niveau === 'succes' ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{message.texte}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button icon={UserPlus} onClick={() => setSelection('nouveau')}>
          Nouveau compte
        </Button>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={recherche}
            onChange={(e) => changerRecherche(e.target.value)}
            placeholder="Nom, prénom ou email…"
            aria-label="Rechercher un compte"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15"
          />
        </div>

        <Select
          aria-label="Filtrer par rôle"
          className="w-full sm:w-44"
          value={role}
          onChange={(e) => {
            setRole(e.target.value)
            setPage(0)
          }}
        >
          <option value="">Tous les rôles</option>
          <option value="enseignant">{libellesRoles.enseignant}s</option>
          <option value="admin">{libellesRoles.admin}s</option>
        </Select>

        <Select
          aria-label="Filtrer par état"
          className="w-full sm:w-44"
          value={etat}
          onChange={(e) => {
            setEtat(e.target.value)
            setPage(0)
          }}
        >
          <option value="">Tous les états</option>
          <option value="actif">Actifs</option>
          <option value="inactif">Désactivés</option>
        </Select>

        <p className="text-sm text-slate-500 sm:ml-auto">
          {total} compte{total > 1 ? 's' : ''}
        </p>
      </div>

      {erreur ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{erreur}</span>
        </div>
      ) : chargement ? (
        <p className="py-10 text-center text-slate-500">Chargement des comptes…</p>
      ) : (
        <>
          <Table
            colonnes={colonnes}
            donnees={resultats}
            onLigneClick={(u) => setSelection(u)}
            classeLigne={(u) => (u.actif ? '' : 'opacity-60')}
            vide="Aucun compte ne correspond à ces critères."
          />
          {total > PAR_PAGE && (
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>
                {debut}–{fin} sur {total}
              </span>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  Précédent
                </Button>
                <Button variant="secondary" size="sm" disabled={derniere} onClick={() => setPage(page + 1)}>
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {selection && (
        <UtilisateurFormModal
          utilisateur={selection === 'nouveau' ? null : selection}
          moi={user}
          onFermer={() => setSelection(null)}
          onTermine={apresEnregistrement}
        />
      )}
    </div>
  )
}