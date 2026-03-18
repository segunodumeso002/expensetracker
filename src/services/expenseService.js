// Reads the API URL injected by Vite at build time.
// If empty or absent, the app runs in localStorage mode (great for local dev).
export const API_URL = import.meta.env.VITE_API_URL
export const isApiMode = Boolean(API_URL)

// ── Internal fetch helper ───────────────────────────────────────────────────

const apiFetch = async (path, options = {}) => {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })

  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const data = await res.json()
      message = data.message ?? message
    } catch {
      // Non-JSON error body — use status code message.
    }
    throw new Error(message)
  }

  return res.json()
}

// ── Public API calls ────────────────────────────────────────────────────────

export const apiGetExpenses = () => apiFetch('/expenses')

export const apiCreateExpense = (expense) =>
  apiFetch('/expenses', { method: 'POST', body: JSON.stringify(expense) })

export const apiUpdateExpense = (id, expense) =>
  apiFetch(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(expense) })

export const apiDeleteExpense = (id) =>
  apiFetch(`/expenses/${id}`, { method: 'DELETE' })
