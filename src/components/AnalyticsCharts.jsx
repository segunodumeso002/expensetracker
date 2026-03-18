import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const CHART_COLORS = ['#22d3ee', '#34d399', '#f59e0b', '#38bdf8', '#f87171', '#a78bfa', '#fb7185']

function AnalyticsCharts({ chartData, formatCurrency }) {
  return (
    <section className="grid gap-6 xl:grid-cols-5">
      <article className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur xl:col-span-3">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h3 className="text-xl font-semibold tracking-tight">Daily Spend Trend</h3>
          <span className="text-xs uppercase tracking-[0.2em] text-slate-400">{chartData.monthLabel}</span>
        </div>

        <ResponsiveContainer width="100%" height={288}>
          <BarChart data={chartData.dailySpend} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
            <CartesianGrid strokeDasharray="4 4" stroke="#334155" opacity={0.4} />
            <XAxis dataKey="day" stroke="#94a3b8" tickLine={false} axisLine={false} />
            <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
            <Tooltip
              cursor={{ fill: 'rgba(14, 116, 144, 0.15)' }}
              formatter={(value) => [formatCurrency(Number(value)), 'Amount']}
            />
            <Bar dataKey="amount" radius={[8, 8, 0, 0]} fill="#22d3ee" />
          </BarChart>
        </ResponsiveContainer>

        {chartData.dailySpend.length === 0 ?
          <p className="mt-3 text-sm text-slate-400">Add expenses in this month to populate the trend chart.</p>
        : null}
      </article>

      <article className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur xl:col-span-2">
        <h3 className="text-xl font-semibold tracking-tight">Category Split</h3>

        <ResponsiveContainer width="100%" height={288}>
          <PieChart>
            <Pie
              data={chartData.categorySpend}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={95}
              paddingAngle={3}
            >
              {chartData.categorySpend.map((entry, index) => (
                <Cell key={`cell-${entry.name}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => [formatCurrency(Number(value)), 'Spent']} />
          </PieChart>
        </ResponsiveContainer>

        <div className="mt-3 space-y-2">
          {chartData.categorySpend.slice(0, 5).map((item, index) => (
            <div key={item.name} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                />
                <span className="text-slate-300">{item.name}</span>
              </div>
              <span className="font-medium text-slate-100">{formatCurrency(item.value)}</span>
            </div>
          ))}
          {chartData.categorySpend.length === 0 ?
            <p className="text-sm text-slate-400">No category data yet for this month.</p>
          : null}
        </div>
      </article>
    </section>
  )
}

export default AnalyticsCharts