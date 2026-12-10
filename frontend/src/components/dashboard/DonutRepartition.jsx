import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

export default function DonutRepartition({ donnees, couleurs }) {
  const total = donnees.reduce((t, d) => t + d.heures, 0)

  if (total === 0) {
    return <p className="py-8 text-center text-sm text-slate-500">Aucune activité sur cette période.</p>
  }

  return (
    <div className="flex items-center gap-5">
      <div className="h-36 w-36 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={donnees}
              dataKey="heures"
              nameKey="type"
              innerRadius="60%"
              outerRadius="100%"
              paddingAngle={1}
              stroke="none"
            >
              {donnees.map((d) => (
                <Cell key={d.type} fill={couleurs[d.type]} />
              ))}
            </Pie>
            <Tooltip formatter={(v, nom) => [`${v} h`, nom]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="space-y-1.5 text-sm text-slate-700">
        {donnees.map((d) => (
          <li key={d.type} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: couleurs[d.type] }} />
            {d.type} · {Math.round((100 * d.heures) / total)} %
            <span className="text-slate-400">({d.heures} h)</span>
          </li>
        ))}
      </ul>
    </div>
  )
}