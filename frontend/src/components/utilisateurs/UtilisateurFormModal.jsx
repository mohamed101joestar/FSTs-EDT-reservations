import { useState } from 'react'
import { Eye, EyeOff, KeyRound, TriangleAlert, UserCheck, UserX } from 'lucide-react'
import api from '../../api/client'
import { Badge, Button, Input, Modal, Select } from '../ui'
import { libellesRoles } from '../../config/menu'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const motDePasseValide = (v) => v.length >= 8 && v.length <= 72

// Champ mot de passe avec bouton pour afficher ce qu'on tape (l'admin doit le communiquer lui-même)
function ChampMotDePasse({ label, value, onChange, error, disabled }) {
  const [afficher, setAfficher] = useState(false)
  return (
    <div>
      <Input
        label={label}
        type={afficher ? 'text' : 'password'}
        autoComplete="new-password"
        maxLength={72}
        value={value}
        onChange={onChange}
        disabled={disabled}
        error={error}
      />
      <div className="mt-1 flex items-center justify-between">
        <p className="text-xs text-slate-500">8 à 72 caractères.</p>
        <button
          type="button"
          onClick={() => setAfficher(!afficher)}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
        >
          {afficher ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {afficher ? 'Masquer' : 'Afficher'}
        </button>
      </div>
    </div>
  )
}

// utilisateur = null : création. moi : le compte connecté.
export default function UtilisateurFormModal({ utilisateur, moi, onFermer, onTermine }) {
  const creation = !utilisateur
  const estMoi = !creation && utilisateur.id === moi.id

  const [vue, setVue] = useState('form') // 'form' | 'desactiver' | 'mdp'
  const [nom, setNom] = useState(utilisateur?.nom ?? '')
  const [prenom, setPrenom] = useState(utilisateur?.prenom ?? '')
  const [email, setEmail] = useState(utilisateur?.email ?? '')
  const [role, setRole] = useState(utilisateur?.role ?? 'enseignant')
  const [motDePasse, setMotDePasse] = useState('')
  const [nouveauMdp, setNouveauMdp] = useState('')
  const [impact, setImpact] = useState(null) // null = chargement, false = indisponible
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)

  const executer = async (action) => {
    setErreur('')
    setEnCours(true)
    try {
      await action()
    } catch (err) {
      // Le backend explique le refus (email déjà utilisé, dernier administrateur...)
      setErreur(err.response?.data?.message || 'Impossible de contacter le serveur.')
    } finally {
      setEnCours(false)
    }
  }

  const nomComplet = utilisateur ? `${utilisateur.prenom} ${utilisateur.nom}` : ''

  // ---- Création et modification ----
  const enregistrer = (ev) => {
    ev.preventDefault()
    const e = {}
    if (!nom.trim() || nom.trim().length > 50) e.nom = 'Le nom est obligatoire (50 caractères maximum).'
    if (!prenom.trim() || prenom.trim().length > 50) e.prenom = 'Le prénom est obligatoire (50 caractères maximum).'
    if (!EMAIL.test(email.trim()) || email.trim().length > 100) e.email = 'Saisissez une adresse email valide.'
    if (creation && !motDePasseValide(motDePasse)) {
      e.motDePasse = 'Le mot de passe doit contenir entre 8 et 72 caractères.'
    }
    setErreurs(e)
    if (Object.keys(e).length > 0) return

    const valeurs = { nom: nom.trim(), prenom: prenom.trim(), email: email.trim(), role }

    if (creation) {
      return executer(async () => {
        await api.post('/utilisateurs', { ...valeurs, mot_de_passe: motDePasse })
        onTermine('Compte créé.')
      })
    }

    // En modification, on n'envoie que ce qui a changé
    const changements = Object.fromEntries(Object.entries(valeurs).filter(([champ, v]) => v !== utilisateur[champ]))
    if (Object.keys(changements).length === 0) {
      setErreur('Aucun changement à enregistrer.')
      return
    }
    executer(async () => {
      await api.put(`/utilisateurs/${utilisateur.id}`, changements)
      onTermine('Compte modifié.')
    })
  }

  // ---- Désactivation : on montre d'abord ce que la personne a encore en cours ----
  const ouvrirDesactivation = async () => {
    setErreur('')
    setImpact(null)
    setVue('desactiver')
    try {
      const { data } = await api.get(`/utilisateurs/${utilisateur.id}`)
      setImpact(data.activite_en_cours)
    } catch {
      setImpact(false)
    }
  }

  const desactiver = () =>
    executer(async () => {
      const { data } = await api.put(`/utilisateurs/${utilisateur.id}/desactiver`)
      const i = data.impact
      const total = i ? i.seances_a_venir + i.reservations_a_venir + i.demandes_en_attente : 0
      if (total > 0) {
        onTermine(
          `Compte désactivé. À traiter : ${i.seances_a_venir} séance(s) à venir, ${i.reservations_a_venir} réservation(s) à venir, ${i.demandes_en_attente} demande(s) en attente.`,
          'avertissement'
        )
      } else {
        onTermine('Compte désactivé.')
      }
    })

  const reactiver = () =>
    executer(async () => {
      await api.put(`/utilisateurs/${utilisateur.id}/reactiver`)
      onTermine('Compte réactivé.')
    })

  // ---- Mot de passe ----
  const reinitialiser = (ev) => {
    ev.preventDefault()
    if (!motDePasseValide(nouveauMdp)) {
      setErreurs({ nouveauMdp: 'Le mot de passe doit contenir entre 8 et 72 caractères.' })
      return
    }
    setErreurs({})
    executer(async () => {
      await api.put(`/utilisateurs/${utilisateur.id}/mot-de-passe`, { mot_de_passe: nouveauMdp })
      onTermine(`Mot de passe de ${nomComplet} réinitialisé.`)
    })
  }

  const retour = () => {
    setErreur('')
    setErreurs({})
    setVue('form')
  }

  // ---- Affichage ----
  const titres = {
    form: creation ? 'Nouveau compte' : 'Modifier le compte',
    desactiver: 'Désactiver le compte',
    mdp: 'Réinitialiser le mot de passe',
  }

  const pieds = {
    form: (
      <>
        <Button variant="secondary" onClick={onFermer} disabled={enCours}>
          Annuler
        </Button>
        <Button type="submit" form="form-utilisateur" loading={enCours}>
          {creation ? 'Créer' : 'Modifier'}
        </Button>
      </>
    ),
    desactiver: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button variant="danger" onClick={desactiver} loading={enCours} disabled={impact === null}>
          Oui, désactiver
        </Button>
      </>
    ),
    mdp: (
      <>
        <Button variant="secondary" onClick={retour} disabled={enCours}>
          Retour
        </Button>
        <Button type="submit" form="form-mdp" loading={enCours}>
          Réinitialiser
        </Button>
      </>
    ),
  }

  const total = impact ? impact.seances_a_venir + impact.reservations_a_venir + impact.demandes_en_attente : 0

  return (
    <Modal ouvert onFermer={onFermer} titre={titres[vue]} pied={pieds[vue]}>
      <div className="space-y-4">
        {erreur && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{erreur}</span>
          </div>
        )}

        {vue === 'form' && (
          <>
            {!creation && !utilisateur.actif && (
              <div className="flex items-center gap-2 rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
                <Badge>Compte désactivé</Badge>
                <span>Cette personne ne peut plus se connecter.</span>
              </div>
            )}

            <form id="form-utilisateur" onSubmit={enregistrer} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Prénom"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  maxLength={50}
                  disabled={enCours}
                  error={erreurs.prenom}
                />
                <Input
                  label="Nom"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  maxLength={50}
                  disabled={enCours}
                  error={erreurs.nom}
                />
              </div>

              <Input
                label="Adresse email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={100}
                disabled={enCours}
                error={erreurs.email}
              />

              <div>
                <Select
                  label="Rôle"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={enCours || estMoi}
                >
                  <option value="enseignant">{libellesRoles.enseignant}</option>
                  <option value="admin">{libellesRoles.admin}</option>
                </Select>
                {estMoi && (
                  <p className="mt-1 text-xs text-slate-500">Vous ne pouvez pas modifier votre propre rôle.</p>
                )}
              </div>

              {creation && (
                <ChampMotDePasse
                  label="Mot de passe"
                  value={motDePasse}
                  onChange={(e) => setMotDePasse(e.target.value)}
                  error={erreurs.motDePasse}
                  disabled={enCours}
                />
              )}
            </form>

            {!creation && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <p className="text-sm font-medium text-slate-700">Actions sur le compte</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={KeyRound}
                    onClick={() => {
                      setErreur('')
                      setVue('mdp')
                    }}
                    disabled={enCours}
                  >
                    Réinitialiser le mot de passe
                  </Button>

                  {utilisateur.actif ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={UserX}
                      onClick={ouvrirDesactivation}
                      disabled={enCours || estMoi}
                      className="border-red-300 text-red-600 hover:bg-red-50"
                    >
                      Désactiver le compte
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" icon={UserCheck} onClick={reactiver} loading={enCours}>
                      Réactiver le compte
                    </Button>
                  )}
                </div>
                {estMoi && utilisateur.actif && (
                  <p className="text-xs text-slate-500">Vous ne pouvez pas désactiver votre propre compte.</p>
                )}
              </div>
            )}
          </>
        )}

        {vue === 'desactiver' && (
          <>
            <p className="text-slate-700">
              Désactiver le compte de <strong>{nomComplet}</strong> ? Cette personne ne pourra plus se connecter.
              Vous pourrez le réactiver à tout moment.
            </p>
            {impact === null ? (
              <p className="text-sm text-slate-500">Vérification des activités en cours…</p>
            ) : impact === false ? (
              <p className="text-sm text-slate-500">Impossible de vérifier les activités en cours de ce compte.</p>
            ) : total === 0 ? (
              <p className="text-sm text-slate-500">Aucune séance, réservation ou demande en cours pour ce compte.</p>
            ) : (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <p>Ce compte a encore :</p>
                <ul className="mt-1 list-disc pl-5">
                  {impact.seances_a_venir > 0 && <li>{impact.seances_a_venir} séance(s) à venir</li>}
                  {impact.reservations_a_venir > 0 && <li>{impact.reservations_a_venir} réservation(s) à venir</li>}
                  {impact.demandes_en_attente > 0 && <li>{impact.demandes_en_attente} demande(s) en attente</li>}
                </ul>
                <p className="mt-2">
                  Ces éléments ne sont pas supprimés : pensez à les réaffecter ou à les traiter.
                </p>
              </div>
            )}
          </>
        )}

        {vue === 'mdp' && (
          <form id="form-mdp" onSubmit={reinitialiser} noValidate className="space-y-4">
            <p className="text-slate-700">
              Nouveau mot de passe de <strong>{nomComplet}</strong> :
            </p>
            <ChampMotDePasse
              label="Nouveau mot de passe"
              value={nouveauMdp}
              onChange={(e) => setNouveauMdp(e.target.value)}
              error={erreurs.nouveauMdp}
              disabled={enCours}
            />
            <p className="text-xs text-slate-500">
              Communiquez-le vous-même à la personne : il n'est pas envoyé par email.
            </p>
          </form>
        )}
      </div>
    </Modal>
  )
}