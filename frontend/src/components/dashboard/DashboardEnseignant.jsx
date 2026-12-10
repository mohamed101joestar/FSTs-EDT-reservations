import { Fragment } from 'react'
import { TriangleAlert } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card } from '../ui'
import Kpi from './Kpi'
import DonutRepartition from './DonutRepartition'
import useStatistiques from '../../hooks/useStatistiques'
import { couleursTypes, dateCourte, quand } from '../../config/tableauDeBord'
import { HORAIRES } from '../../config/horaires'
import { aujourdhui, ajouterJours, libelleSemaine, nomJour } from '../../utils/calendrier'

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)

const styleTuile = (o) =>
  o.type === 'reservation'
    ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
    : 'border-accent-500 bg-accent-100 text-amber-900'

export default function DashboardEnseignant() {
  const { donnees: d, erreur } = useStatistiques('/statistiques/moi')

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
  if (!d) return <p className="py-10 text-center text-slate-500">Chargement du tableau de bord…</p>

  const attente = d.en_attente.reservations + d.en_attente.demandes
  const couleurs = couleursTypes(d.repartition_heures.map((r) => r.type))
  const courante = d.heures_par_semaine.find((s) => s.courante)?.semaine
  const today = aujourdhui()

  // Ma semaine : les plages standard en colonnes, les jours en lignes (le dimanche seulement s'il y a une activité)
  const parCase = new Map()
  const horsPlages = []
  for (const o of d.semaine_detail) {
    const cle = `${o.debut}-${o.fin}`
    if (!HORAIRES.some((h) => h.cle === cle)) {
      horsPlages.push(o)
      continue
    }
    const k = `${o.jour}|${cle}`
    parCase.set(k, [...(parCase.get(k) ?? []), o])
  }
  const aDimanche = d.semaine_detail.some((o) => o.jour === 'dimanche')
  const jours = JOURS.slice(0, aDimanche ? 7 : 6).map((jour, i) => ({ jour, date: ajouterJours(d.semaine.debut, i) }))

  const serie = d.heures_par_semaine.map((s) => ({ ...s, etiquette: dateCourte(s.semaine) }))
  const { acceptees, traitees } = d.acceptation

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi
          label="Prochaine séance"
          valeur={d.prochaine ? quand(d.prochaine.date, d.prochaine.debut) : 'Aucune'}
          valeurClasse="text-xl"
          sous={d.prochaine ? `${d.prochaine.titre} · ${d.prochaine.salle}` : 'rien de prévu à venir'}
          accent="bleu"
        />
        <Kpi
          label="Heures cette semaine"
          valeur={`${d.heures.semaine} h`}
          sous={`moyenne : ${d.heures.moyenne} h par semaine`}
        />
        <Kpi
          label="En attente de réponse"
          valeur={attente}
          sous={
            attente === 0
              ? 'rien en attente'
              : `${d.en_attente.reservations} réservation(s), ${d.en_attente.demandes} changement(s)`
          }
          accent={attente > 0 ? 'jaune' : 'aucun'}
        />
      </div>

      <Card
        title="Ma semaine"
        action={
          <span className="text-sm text-slate-500">
            {libelleSemaine(d.semaine.debut, ajouterJours(d.semaine.debut, aDimanche ? 6 : 5))}
          </span>
        }
      >
        <div className="overflow-x-auto">
          <div
            className="grid min-w-[560px] gap-1.5"
            style={{ gridTemplateColumns: `72px repeat(${HORAIRES.length}, minmax(0, 1fr))` }}
          >
            <div />
            {HORAIRES.map((h) => (
              <div key={h.cle} className="py-1 text-center text-xs font-semibold text-slate-600">
                {h.debut} – {h.fin}
              </div>
            ))}
            {jours.map(({ jour, date }) => (
              <Fragment key={jour}>
                <div
                  className={`flex flex-col justify-center rounded-lg px-1.5 ${
                    date === today ? 'bg-brand-50 text-brand-700' : ''
                  }`}
                >
                  <span className="text-sm font-semibold">{majuscule(jour).slice(0, 3)}</span>
                  <span className="text-xs text-slate-500">{dateCourte(date)}</span>
                </div>
                {HORAIRES.map((h) => (
                  <div
                    key={`${jour}-${h.cle}`}
                    className="flex min-h-14 flex-col gap-1 rounded-lg border border-dashed border-slate-200 p-1"
                  >
                    {(parCase.get(`${jour}|${h.cle}`) ?? []).map((o, i) => (
                      <div key={i} className={`rounded-md border-l-4 px-2 py-1 text-xs ${styleTuile(o)}`}>
                        <p className="font-semibold leading-tight">{o.titre}</p>
                        <p>
                          {o.salle}
                          {o.deplacee ? ' · déplacée' : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
        {horsPlages.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Hors des plages standard :{' '}
            {horsPlages
              .map((o) => `${o.titre} (${nomJour(o.date)} ${o.debut}–${o.fin})`)
              .join(', ')}
          </p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card title="Ma charge horaire">
          <ResponsiveContainer width="100%" height={230}>
            <BarChart data={serie} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="etiquette" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} unit=" h" tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(v) => [`${v} h`, 'Heures']}
                labelFormatter={(l) => `Semaine du ${l}`}
                cursor={{ fill: 'rgba(15,23,42,0.04)' }}
              />
              {d.heures.moyenne > 0 && <ReferenceLine y={d.heures.moyenne} stroke="#dc2626" strokeDasharray="4 3" />}
              <Bar dataKey="heures" radius={[4, 4, 0, 0]}>
                {serie.map((s) => (
                  <Cell
                    key={s.semaine}
                    fill={s.courante ? '#f0b429' : s.semaine > courante ? 'rgba(31,91,192,0.35)' : '#1f5bc0'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Mes heures par type">
          <DonutRepartition donnees={d.repartition_heures} couleurs={couleurs} />
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-700">
            <span className="font-medium">Mes demandes :</span>{' '}
            {traitees === 0 ? 'aucune traitée pour le moment' : `${acceptees} acceptée${acceptees > 1 ? 's' : ''} sur ${traitees}`}
          </p>
        </Card>
      </div>
    </div>
  )
}