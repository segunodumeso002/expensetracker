import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import {
  isApiMode,
  apiGetExpenses,
  apiCreateExpense,
  apiUpdateExpense,
  apiDeleteExpense,
} from './services/expenseService.js'

const STORAGE_KEY = 'expense-tracker-expenses-v1'
const SETTINGS_KEY = 'expense-tracker-settings-v1'
const AnalyticsCharts = lazy(() => import('./components/AnalyticsCharts.jsx'))

const categories = ['Food & Drinks', 'Housing', 'Transport', 'Utilities', 'Health', 'Shopping', 'Education']

const initialExpenses = [
  { id: 1, date: '2026-03-16', category: 'Transport', note: 'Ride sharing', amount: 18.4, status: 'Cleared' },
  { id: 2, date: '2026-03-15', category: 'Food & Drinks', note: 'Groceries', amount: 72.2, status: 'Cleared' },
  { id: 3, date: '2026-03-14', category: 'Housing', note: 'Internet bill', amount: 45, status: 'Pending' },
  { id: 4, date: '2026-03-13', category: 'Health', note: 'Pharmacy', amount: 24.1, status: 'Cleared' },
  { id: 5, date: '2026-03-12', category: 'Utilities', note: 'Electricity', amount: 89.3, status: 'Cleared' },
]

const formatCurrency = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value)

const formatDisplayDate = (isoDate) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${isoDate}T00:00:00`))

const getTodayDateInput = () => new Date().toISOString().split('T')[0]

const getResetFormState = () => ({
  date: getTodayDateInput(),
  category: categories[0],
  note: '',
  amount: '',
  status: 'Cleared',
})

const isValidStoredExpense = (expense) =>
  expense &&
  typeof expense.id !== 'undefined' &&
  typeof expense.date === 'string' &&
  typeof expense.category === 'string' &&
  typeof expense.note === 'string' &&
  typeof expense.amount === 'number' &&
  Number.isFinite(expense.amount) &&
  (expense.status === 'Cleared' || expense.status === 'Pending')

function App() {
  const [expenses, setExpenses] = useState(initialExpenses)
  const [formData, setFormData] = useState(getResetFormState)
  const [errors, setErrors] = useState({})
  const [editingExpenseId, setEditingExpenseId] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [apiError, setApiError] = useState(null)
  const [budgetLimit, setBudgetLimit] = useState(() => {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY)
      if (stored) {
        const { budget } = JSON.parse(stored)
        if (typeof budget === 'number' && budget > 0) return budget
      }
    } catch {}
    return 4000
  })
  const [isEditingBudget, setIsEditingBudget] = useState(false)
  const [budgetInput, setBudgetInput] = useState('')
  const [monthOffset, setMonthOffset] = useState(0)

  useEffect(() => {
    if (isApiMode) {
      setIsLoading(true)
      apiGetExpenses()
        .then((data) => setExpenses(Array.isArray(data) ? data : []))
        .catch((err) => setApiError(`Unable to load expenses: ${err.message}`))
        .finally(() => setIsLoading(false))
      return
    }

    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (!stored) return

      const parsed = JSON.parse(stored)
      if (!Array.isArray(parsed)) return

      const validExpenses = parsed.filter(isValidStoredExpense)
      if (validExpenses.length > 0) setExpenses(validExpenses)
    } catch {
      // Ignore corrupted storage and keep seeded data.
    }
  }, [])

  useEffect(() => {
    if (!isApiMode) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses))
    }
  }, [expenses])

  useEffect(() => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ budget: budgetLimit }))
  }, [budgetLimit])

  const analytics = useMemo(() => {
    const now = new Date()
    const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
    const ty = target.getFullYear()
    const tm = target.getMonth()

    const monthExpenses = expenses.filter((expense) => {
      const d = new Date(`${expense.date}T00:00:00`)
      return d.getFullYear() === ty && d.getMonth() === tm
    })

    const totalSpent = monthExpenses.reduce((sum, expense) => sum + expense.amount, 0)
    const remaining = Math.max(budgetLimit - totalSpent, 0)

    const spendByCategory = monthExpenses.reduce((acc, expense) => {
      const current = acc[expense.category] ?? 0
      return { ...acc, [expense.category]: current + expense.amount }
    }, {})

    const topCategory = Object.entries(spendByCategory).sort((a, b) => b[1] - a[1])[0]
    const topCategoryName = topCategory ? topCategory[0] : 'No data'
    const topCategoryShare = topCategory
      ? `${Math.round((topCategory[1] / Math.max(totalSpent, 1)) * 100)}% of total spend`
      : 'No spending yet'

    return {
      totalSpent,
      transactions: monthExpenses.length,
      topCategoryName,
      topCategoryShare,
      remaining,
      remainingPercent: Math.max(Math.round((remaining / budgetLimit) * 100), 0),
      spentPercent: Math.min(Math.round((totalSpent / budgetLimit) * 100), 100),
    }
  }, [expenses, monthOffset, budgetLimit])

  const chartData = useMemo(() => {
    const now = new Date()
    const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
    const targetYear = target.getFullYear()
    const targetMonth = target.getMonth()

    const currentMonthExpenses = expenses.filter((expense) => {
      const expenseDate = new Date(`${expense.date}T00:00:00`)
      return expenseDate.getFullYear() === targetYear && expenseDate.getMonth() === targetMonth
    })

    const dailyTotals = currentMonthExpenses.reduce((acc, expense) => {
      const day = new Date(`${expense.date}T00:00:00`).getDate()
      acc[day] = (acc[day] ?? 0) + expense.amount
      return acc
    }, {})

    const dailySpend = Object.entries(dailyTotals)
      .map(([day, amount]) => ({ day, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => Number(a.day) - Number(b.day))

    const categoryTotals = currentMonthExpenses.reduce((acc, expense) => {
      acc[expense.category] = (acc[expense.category] ?? 0) + expense.amount
      return acc
    }, {})

    const categorySpend = Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value: Number(value.toFixed(2)) }))
      .sort((a, b) => b.value - a.value)

    return {
      monthLabel: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(target),
      dailySpend,
      categorySpend,
    }
  }, [expenses, monthOffset])

  const validateForm = () => {
    const validationErrors = {}

    if (!formData.date) validationErrors.date = 'Date is required.'
    if (!formData.category) validationErrors.category = 'Category is required.'
    if (!formData.note.trim()) validationErrors.note = 'Short note is required.'

    const amount = Number(formData.amount)
    if (!formData.amount) {
      validationErrors.amount = 'Amount is required.'
    } else if (Number.isNaN(amount) || amount <= 0) {
      validationErrors.amount = 'Amount must be greater than 0.'
    }

    setErrors(validationErrors)
    return Object.keys(validationErrors).length === 0
  }

  const handleInputChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmitExpense = async (event) => {
    event.preventDefault()
    if (!validateForm()) return

    const expensePayload = {
      date: formData.date,
      category: formData.category,
      note: formData.note.trim(),
      amount: Number(formData.amount),
      status: formData.status,
    }

    try {
      if (isApiMode) {
        if (editingExpenseId === null) {
          const created = await apiCreateExpense(expensePayload)
          setExpenses((prev) => [created, ...prev])
        } else {
          const updated = await apiUpdateExpense(String(editingExpenseId), expensePayload)
          setExpenses((prev) =>
            prev.map((expense) => (expense.id === editingExpenseId ? { ...expense, ...updated } : expense))
          )
        }
      } else {
        const normalizedExpense = { id: editingExpenseId ?? Date.now(), ...expensePayload }
        setExpenses((prev) =>
          editingExpenseId === null
            ? [normalizedExpense, ...prev]
            : prev.map((expense) => (expense.id === editingExpenseId ? normalizedExpense : expense))
        )
      }

      setEditingExpenseId(null)
      setFormData(getResetFormState)
      setErrors({})
    } catch (err) {
      setApiError(`Failed to save expense: ${err.message}`)
    }
  }

  const handleEditExpense = (expense) => {
    setEditingExpenseId(expense.id)
    setFormData({
      date: expense.date,
      category: expense.category,
      note: expense.note,
      amount: String(expense.amount),
      status: expense.status,
    })
    setErrors({})
  }

  const handleCancelEdit = () => {
    setEditingExpenseId(null)
    setFormData(getResetFormState)
    setErrors({})
  }

  const handleDeleteExpense = async (expenseId) => {
    try {
      if (isApiMode) await apiDeleteExpense(String(expenseId))
      setExpenses((prev) => prev.filter((expense) => expense.id !== expenseId))
      if (editingExpenseId === expenseId) handleCancelEdit()
    } catch (err) {
      setApiError(`Failed to delete expense: ${err.message}`)
    }
  }

  const handleExportCsv = () => {
    const header = ['Date', 'Category', 'Note', 'Amount', 'Status']
    const rows = expenses.map((expense) => [
      expense.date,
      expense.category,
      expense.note,
      expense.amount.toFixed(2),
      expense.status,
    ])

    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const fileUrl = URL.createObjectURL(blob)
    link.href = fileUrl
    link.download = `expenses-${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(fileUrl)
  }

  const metrics = [
    {
      label: 'Total Spent',
      value: formatCurrency(analytics.totalSpent),
      delta: `${analytics.spentPercent}% of ${formatCurrency(budgetLimit)} budget`,
    },
    {
      label: 'Transactions',
      value: String(analytics.transactions),
      delta: `${expenses.filter((item) => item.status === 'Pending').length} pending entries`,
    },
    {
      label: 'Top Category',
      value: analytics.topCategoryName,
      delta: analytics.topCategoryShare,
    },
    {
      label: 'Budget Remaining',
      value: formatCurrency(analytics.remaining),
      delta: `${analytics.remainingPercent}% of ${formatCurrency(budgetLimit)} budget left`,
    },
  ]

  return (
    <>
      {isLoading ?
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="rounded-2xl bg-slate-900 p-8 text-center shadow-2xl ring-1 ring-white/10">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-cyan-300 border-t-transparent" />
            <p className="mt-4 text-sm text-slate-300">Loading expenses...</p>
          </div>
        </div>
      : null}
      {apiError ?
        <div className="fixed bottom-6 right-6 z-50 max-w-sm rounded-2xl border border-rose-300/30 bg-rose-950/90 p-4 shadow-xl backdrop-blur">
          <p className="text-sm text-rose-200">{apiError}</p>
          <button
            onClick={() => setApiError(null)}
            className="mt-2 text-xs text-rose-400 underline hover:text-rose-300"
          >
            Dismiss
          </button>
        </div>
      : null}
      <div className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto grid w-full max-w-7xl gap-6 lg:grid-cols-[260px,1fr]">
        <aside className="rounded-3xl border border-cyan-300/20 bg-slate-900/80 p-6 backdrop-blur">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.24em] text-cyan-300">Portfolio Project</p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight">Expense Tracker</h1>
          </div>

          <nav className="space-y-2">
            {['Dashboard', 'Add Expense', 'Categories', 'Analytics', 'Exports'].map((item, index) => (
              <button
                key={item}
                className={`w-full rounded-xl px-4 py-3 text-left text-sm transition ${
                  index === 0
                    ? 'bg-cyan-400/20 text-cyan-100 ring-1 ring-cyan-300/30'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {item}
              </button>
            ))}
          </nav>

          <div className="mt-8 rounded-2xl bg-gradient-to-br from-cyan-500/20 via-emerald-400/10 to-transparent p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-200">Monthly Budget</p>
            {isEditingBudget ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const val = Number(budgetInput)
                  if (val > 0) { setBudgetLimit(val); setIsEditingBudget(false) }
                }}
                className="mt-2 space-y-2"
              >
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  className="w-full rounded-lg border border-white/20 bg-slate-800 px-3 py-1.5 text-sm outline-none ring-cyan-300/50 focus:ring-2"
                  autoFocus
                />
                <div className="flex gap-2">
                  <button type="submit" className="rounded-lg bg-emerald-400/20 px-3 py-1 text-xs text-emerald-100 hover:bg-emerald-400/30">
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingBudget(false)}
                    className="rounded-lg border border-white/15 px-3 py-1 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p className="mt-2 text-lg font-medium">Stay under {formatCurrency(budgetLimit)}</p>
                <p className="mt-1 text-sm text-slate-300">You are currently at {analytics.spentPercent}% of your target budget.</p>
                <button
                  type="button"
                  onClick={() => { setBudgetInput(String(budgetLimit)); setIsEditingBudget(true) }}
                  className="mt-2 text-xs text-cyan-400 underline hover:text-cyan-300"
                >
                  Edit budget
                </button>
              </>
            )}
          </div>
        </aside>

        <main className="space-y-6">
          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl shadow-cyan-900/20 backdrop-blur">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-cyan-300">Monthly analytics</p>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMonthOffset((o) => o - 1)}
                    className="rounded-full p-1 text-slate-400 transition hover:bg-slate-700 hover:text-white"
                    aria-label="Previous month"
                  >
                    &#8249;
                  </button>
                  <h2 className="text-3xl font-semibold tracking-tight">{chartData.monthLabel} Overview</h2>
                  <button
                    type="button"
                    onClick={() => setMonthOffset((o) => Math.min(o + 1, 0))}
                    disabled={monthOffset === 0}
                    className="rounded-full p-1 text-slate-400 transition hover:bg-slate-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                    aria-label="Next month"
                  >
                    &#8250;
                  </button>
                </div>
              </div>
              <button
                onClick={handleExportCsv}
                className="rounded-xl border border-cyan-300/40 bg-cyan-300/10 px-4 py-2 text-sm font-medium text-cyan-100 transition hover:bg-cyan-300/20"
              >
                Export CSV
              </button>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {metrics.map((metric) => (
                <article key={metric.label} className="rounded-2xl bg-slate-800/60 p-4 ring-1 ring-white/5">
                  <p className="text-sm text-slate-300">{metric.label}</p>
                  <p className="mt-2 text-2xl font-semibold tracking-tight">{metric.value}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.18em] text-emerald-300">{metric.delta}</p>
                </article>
              ))}
            </div>
          </section>

          <Suspense
            fallback={
              <section className="grid gap-6 xl:grid-cols-5">
                <article className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur xl:col-span-3">
                  <div className="h-72 animate-pulse rounded-2xl bg-slate-800/80" />
                </article>
                <article className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur xl:col-span-2">
                  <div className="h-72 animate-pulse rounded-2xl bg-slate-800/80" />
                </article>
              </section>
            }
          >
            <AnalyticsCharts chartData={chartData} formatCurrency={formatCurrency} />
          </Suspense>

          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur">
            <div className="mb-4">
              <h3 className="text-xl font-semibold tracking-tight">
                {editingExpenseId === null ? 'Add Expense' : 'Edit Expense'}
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Capture transactions quickly with validation and categorized tracking.
              </p>
            </div>

            <form onSubmit={handleSubmitExpense} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              <label className="block">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Date</span>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none ring-cyan-300/50 transition focus:ring-2"
                />
                {errors.date ? <p className="mt-1 text-xs text-rose-300">{errors.date}</p> : null}
              </label>

              <label className="block">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Category</span>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none ring-cyan-300/50 transition focus:ring-2"
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                {errors.category ? <p className="mt-1 text-xs text-rose-300">{errors.category}</p> : null}
              </label>

              <label className="block xl:col-span-2">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Note</span>
                <input
                  type="text"
                  name="note"
                  placeholder="Describe this expense"
                  value={formData.note}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none ring-cyan-300/50 transition focus:ring-2"
                />
                {errors.note ? <p className="mt-1 text-xs text-rose-300">{errors.note}</p> : null}
              </label>

              <label className="block">
                <span className="mb-2 block text-xs uppercase tracking-[0.18em] text-slate-400">Amount (USD)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  name="amount"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none ring-cyan-300/50 transition focus:ring-2"
                />
                {errors.amount ? <p className="mt-1 text-xs text-rose-300">{errors.amount}</p> : null}
              </label>

              <div className="md:col-span-2 xl:col-span-5 flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-slate-300">
                  <span>Status</span>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-sm outline-none ring-cyan-300/50 transition focus:ring-2"
                  >
                    <option value="Cleared">Cleared</option>
                    <option value="Pending">Pending</option>
                  </select>
                </label>

                <button
                  type="submit"
                  className="rounded-xl bg-emerald-400/20 px-4 py-2 text-sm font-medium text-emerald-100 transition hover:bg-emerald-400/30"
                >
                  {editingExpenseId === null ? 'Save Expense' : 'Update Expense'}
                </button>
                {editingExpenseId !== null ?
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800"
                  >
                    Cancel Edit
                  </button>
                : null}
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-6 backdrop-blur">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xl font-semibold tracking-tight">Recent Expenses</h3>
              <span className="text-sm text-slate-400">Latest {Math.min(expenses.length, 10)} entries</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="text-slate-400">
                    <th className="pb-3 font-medium">Date</th>
                    <th className="pb-3 font-medium">Category</th>
                    <th className="pb-3 font-medium">Note</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {expenses.slice(0, 10).map((expense) => (
                    <tr key={expense.id} className="text-slate-200">
                      <td className="py-3">{formatDisplayDate(expense.date)}</td>
                      <td className="py-3">{expense.category}</td>
                      <td className="py-3">{expense.note}</td>
                      <td className="py-3 font-medium text-cyan-200">{formatCurrency(expense.amount)}</td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            expense.status === 'Cleared'
                              ? 'bg-emerald-400/20 text-emerald-200'
                              : 'bg-amber-400/20 text-amber-200'
                          }`}
                        >
                          {expense.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditExpense(expense)}
                            className="rounded-md bg-cyan-400/20 px-2 py-1 text-xs font-medium text-cyan-100 hover:bg-cyan-400/30"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(expense.id)}
                            className="rounded-md bg-rose-400/20 px-2 py-1 text-xs font-medium text-rose-100 hover:bg-rose-400/30"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
    </>
  )
}

export default App
