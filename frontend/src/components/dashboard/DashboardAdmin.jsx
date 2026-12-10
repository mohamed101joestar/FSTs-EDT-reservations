import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardList, Repeat, TriangleAlert } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Card } from '../ui'
import Kpi from './Kpi'
import DonutRepartition from './DonutRepartition'
import useStatistiques from '../../hooks/useStatistiques'
import { couleursTypes, dateCourte, depuis } from '../../config/tableauDeBord'
import { libelleType } from '../../config/demandes'
import { formaterDate } from '../../utils/dates'

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// Cinq niveaux de bleu, du clair (libre) au sombre (saturé)
const niveau = (p) =>
  p < 20
    ? { fond: '#eef5ff', texte: '#123a7d' }
    : p < 40
      ? { fond: '#d9e8ff', texte: '#123a7d' }
      : p < 60
        ? { fond: '#9dc0f0', texte: '#0d2a5c' }
        : p < 80
          ? { fond: '#4f86d6', texte: '#ffffff' }
          : { fond: '#1f5bc0', texte: '#ffffff' }

function CarteChaleur({ jours, horaires, valeurs }) {
  return (
    <div>
      <div className="grid gap-1" style={{ gridTemplateColumns: `40px repeat(${horaires.length}, minmax(0, 1fr))` }}>
        <div />
        {horaires.map((h) => (
          <div key={h} className="py-1 text-center text-xs text-slate-500">
            {h.split('-')[0].replace(':', 'h')}
          </div>
        ))}
        {jours.map((jour, i) => (
          <Fragment key={jour}>
            <div className="flex items-center text-xs text-slate-500">{majuscule(jour.slice(0, 3))}</div>
            {horaires.map((h, j) => {
              const p = valeurs[i][j]
              const n = niveau(p)
              return (
                <div
                  key={h}
                  title={`${majuscule(jour)} ${h.replace('-', ' – ')} : ${p} % des salles occupées`}
                  className="rounded-md py-3 text-center text-sm font-medium"
                  style={{ background: n.fond, color: n.texte }}
                >
                  {p}
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <span>0 %</span>
        {['#eef5ff', '#d9e8ff', '#9dc0f0', '#4f86d6', '#1f5bc0'].map((c) => (
          <span key={c} className="h-3 w-6 rounded-sm" style={{ background: c }} />
        ))}
        <span>100 %</span>
      </div>
    </div>
  )
}

const iconeA = { reservation: ClipboardList, demande: Repeat, conflit: TriangleAlert }
const lienA = { reservation: '/reservations', demande: '/demandes', conflit: '/conflits' }

function libelleATraiter(a) {
  if (a.type === 'reservation') {
    return {
      titre: `Réservation · ${a.salle} · ${formaterDate(a.date)} à ${a.heure}`,
      detail: a.enseignant,
    }
  }
  if (a.type === 'demande') {
    return {
      titre: `${libelleType(a.type_demande)} · ${a.module}${a.date ? ` · ${formaterDate(a.date)}` : ''}`,
      detail: a.enseignant,
    }
  }
  return { titre: `Conflit · ${a.description}`, detail: null }
}

export default function DashboardAdmin() {
  const { donnees: d, erreur } = useStatistiques('/statistiques')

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

  const { cartes } = d
  const variation = cartes.occupation.variation
  const couleurs = couleursTypes(d.activite_enseignants.types)
  const lignes = d.activite_enseignants.enseignants.map((e) => ({
    nom: `${e.prenom} ${e.nom} · ${e.total} h`,
    par_type: e.par_type,
  }))
  const serie = d.demandes_par_semaine.map((s) => ({ ...s, etiquette: dateCourte(s.semaine) }))

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="À traiter"
          valeur={cartes.a_traiter}
          sous={`${cartes.reservations_en_attente} réservation(s), ${cartes.demandes_en_attente} changement(s)`}
          accent="jaune"
        />
        <Kpi
          label="Conflits ouverts"
          valeur={cartes.conflits_ouverts}
          sous={cartes.conflits_ouverts > 0 ? 'à résoudre' : 'aucun conflit'}
          accent={cartes.conflits_ouverts > 0 ? 'rouge' : 'aucun'}
          to="/conflits"
        />
        <Kpi
          label="Occupation des salles"
          valeur={`${cartes.occupation.pourcentage} %`}
          sous={
            variation === 0
              ? 'stable vs semaine passée'
              : `${variation > 0 ? '+' : ''}${variation} pts vs semaine passée`
          }
          sousClasse={variation > 0 ? 'text-emerald-600' : variation < 0 ? 'text-red-600' : 'text-slate-500'}
        />
        <Kpi label="Remplissage moyen" valeur={`${cartes.remplissage_moyen} %`} sous="étudiants / places" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Occupation par jour et horaire">
          <CarteChaleur
            jours={d.carte_chaleur.jours}
            horaires={d.carte_chaleur.horaires}
            valeurs={d.carte_chaleur.valeurs}
          />
        </Card>

        <Card title="Demandes par semaine">
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={serie} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="etiquette" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip labelFormatter={(l) => `Semaine du ${l}`} />
              <Legend />
              <Line type="monotone" dataKey="reservations" name="Réservations" stroke="#1f5bc0" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="changements" name="Changements" stroke="#f0b429" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Activité des enseignants">
          {lignes.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Aucune activité cette semaine.</p>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(180, lignes.length * 38 + 60)}>
              <BarChart data={lignes} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 12 }} unit=" h" />
                <YAxis type="category" dataKey="nom" width={170} tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v, nom) => [`${v} h`, nom]} cursor={{ fill: 'rgba(15,23,42,0.04)' }} />
                <Legend />
                {d.activite_enseignants.types.map((t) => (
                  <Bar key={t} dataKey={(ligne) => ligne.par_type[t] ?? 0} name={t} stackId="a" fill={couleurs[t]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Répartition des heures">
          <DonutRepartition donnees={d.repartition_heures} couleurs={couleurs} />
        </Card>
      </div>

      <Card title="À traiter en priorité">
        {d.a_traiter.length === 0 ? (
          <p className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Rien à traiter pour le moment.
          </p>
        ) : (
          <ul className="-my-2 divide-y divide-slate-100">
            {d.a_traiter.map((a) => {
              const Icone = iconeA[a.type]
              const t = libelleATraiter(a)
              return (
                <li key={`${a.type}-${a.id}`}>
                  <Link to={lienA[a.type]} className="flex items-center gap-3 py-3 hover:text-brand-700">
                    <Icone className={`h-4 w-4 shrink-0 ${a.type === 'conflit' ? 'text-red-500' : 'text-slate-400'}`} />
                    <span className="flex-1 text-sm text-slate-800">
                      {t.titre}
                      {t.detail && <span className="block text-xs text-slate-500">{t.detail}</span>}
                    </span>
                    <span className="text-xs text-slate-500">{depuis(a.depuis)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
    </div>
  )
}