import { Button, Modal } from '../ui'
import { dateHeure, libelleAction, libelleEntite } from '../../config/historique'

function Ligne({ label, children }) {
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-28 shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-900">{children}</dd>
    </div>
  )
}

// Les valeurs avant et après sont enregistrées sous forme de texte JSON
const analyser = (texte) => {
  if (!texte) return null
  try {
    const valeur = JSON.parse(texte)
    return valeur && typeof valeur === 'object' && !Array.isArray(valeur) ? valeur : null
  } catch {
    return null
  }
}

const formater = (v) => {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Oui' : 'Non'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

const nomChamp = (cle) => {
  const texte = cle.replace(/_/g, ' ')
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

// Jamais d'information de mot de passe à l'écran
const affichable = (cle) => !cle.includes('mot_de_passe')

export default function HistoriqueDetailModal({ ligne, onFermer }) {
  const avant = analyser(ligne.ancienne_valeur)
  const apres = analyser(ligne.nouvelle_valeur)

  let detail = null
  if (avant && apres) {
    const cles = [...new Set([...Object.keys(avant), ...Object.keys(apres)])].filter(affichable)
    const changes = cles.filter((c) => JSON.stringify(avant[c]) !== JSON.stringify(apres[c]))
    detail = (
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Ce qui a changé</p>
        {changes.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune valeur n'a changé.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {changes.map((c) => (
              <li key={c} className="px-3 py-2 text-sm">
                <span className="block text-xs text-slate-500">{nomChamp(c)}</span>
                <span className="text-slate-500 line-through">{formater(avant[c])}</span>
                <span className="mx-2 text-slate-400">→</span>
                <span className="font-medium text-slate-900">{formater(apres[c])}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  } else if (apres || avant) {
    const valeurs = apres ?? avant
    detail = (
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">
          {apres ? 'Valeurs enregistrées' : 'Valeurs avant la suppression'}
        </p>
        <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {Object.keys(valeurs)
            .filter(affichable)
            .map((c) => (
              <div key={c} className="flex gap-4 px-3 py-2 text-sm">
                <dt className="w-40 shrink-0 text-slate-500">{nomChamp(c)}</dt>
                <dd className="font-medium text-slate-900">{formater(valeurs[c])}</dd>
              </div>
            ))}
        </dl>
      </div>
    )
  } else if (ligne.ancienne_valeur || ligne.nouvelle_valeur) {
    detail = (
      <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
        {ligne.ancienne_valeur ?? ''}
        {ligne.ancienne_valeur && ligne.nouvelle_valeur ? '\n→\n' : ''}
        {ligne.nouvelle_valeur ?? ''}
      </pre>
    )
  } else {
    detail = <p className="text-sm text-slate-500">Aucun détail enregistré pour cette action.</p>
  }

  return (
    <Modal
      ouvert
      onFermer={onFermer}
      titre={libelleAction(ligne.action, ligne.entite_concernee)}
      pied={
        <Button variant="secondary" onClick={onFermer}>
          Fermer
        </Button>
      }
    >
      <div className="space-y-4">
        <dl className="divide-y divide-slate-100">
          <Ligne label="Date">{dateHeure(ligne.date_action)}</Ligne>
          <Ligne label="Personne">
            {ligne.utilisateur_prenom} {ligne.utilisateur_nom}
          </Ligne>
          <Ligne label="Élément">
            {libelleEntite(ligne.entite_concernee)} n° {ligne.id_entite}
          </Ligne>
          <Ligne label="Code">
            <code className="text-xs">{ligne.action}</code>
          </Ligne>
        </dl>
        {detail}
      </div>
    </Modal>
  )
}