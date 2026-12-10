import { Link } from 'react-router-dom'

const accents = {
  jaune: 'border-t-accent-500',
  rouge: 'border-t-red-500',
  bleu: 'border-t-brand-600',
  aucun: 'border-t-transparent',
}

export default function Kpi({ label, valeur, sous, sousClasse = 'text-slate-500', accent = 'aucun', valeurClasse = 'text-2xl', to }) {
  const contenu = (
    <>
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-1 font-semibold text-slate-900 ${valeurClasse}`}>{valeur}</p>
      {sous && <p className={`mt-0.5 text-xs ${sousClasse}`}>{sous}</p>}
    </>
  )
  const classes = `block rounded-xl border border-t-4 border-slate-200 bg-white p-4 shadow-sm ${accents[accent]}`

  return to ? (
    <Link to={to} className={`${classes} hover:border-brand-500`}>
      {contenu}
    </Link>
  ) : (
    <div className={classes}>{contenu}</div>
  )
}