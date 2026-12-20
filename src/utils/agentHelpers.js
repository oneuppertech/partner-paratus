// MUST match normalizePhone in supabase/functions/agent-portal-admin/index.ts
export const normalizePhone = (raw = '') => {
  const d = String(raw).replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('0')) return '234' + d.slice(1)
  if (d.length === 10) return '234' + d
  return d
}

export const looksLikePhone = (v = '') => /^\d{10,13}$/.test(String(v).replace(/[\s+\-()]/g, ''))

export const formatCurrency = (value) => {
  if (!value) return '₦0.00'
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(value)
}

export const formatNairaShort = (value) =>
  new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(value || 0)

export const formatDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-NG', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'A'

// Same rules as the admin loans page
export const getStatusBadge = (loan) => {
  if (!loan.status || !loan.expiry_date) return { text: 'N/A', color: 'gray' }
  const today = new Date()
  const expiry = new Date(loan.expiry_date)
  const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
  if (loan.status === 'active') {
    if (diffDays > 5) return { text: 'active', color: 'green' }
    if (diffDays > 0) return { text: `active < ${diffDays} day${diffDays > 1 ? 's' : ''}`, color: 'red' }
    return { text: 'closed', color: 'red' }
  }
  if (loan.status === 'completed') return { text: 'completed', color: 'blue' }
  if (loan.status === 'defaulted') return { text: 'defaulted', color: 'blue' }
  return { text: loan.status, color: 'gray' }
}

export const badgeClass = {
  green: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  red: 'bg-red-50 text-red-700 ring-1 ring-red-200',
  blue: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200',
  gray: 'bg-gray-100 text-gray-600 ring-1 ring-gray-200'
}

export const STATUS_FILTERS = ['All', 'Active', 'Active < 5 days', 'Closed', 'Completed', 'Defaulted']

export const filterLoansByStatus = (loans, selected) => {
  if (!selected || selected === 'All') return loans
  const sel = selected.toLowerCase()
  return loans.filter((l) => {
    const badge = getStatusBadge(l).text.toLowerCase()
    if (sel === 'active') return badge === 'active'
    if (sel === 'active < 5 days') return badge.startsWith('active <')
    return badge === sel
  })
}
