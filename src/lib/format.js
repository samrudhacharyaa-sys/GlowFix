export const STATUS_TONES = {
  Pending: 'pending',
  'In Progress': 'progress',
  Resolved: 'resolved',
}

const LOCALES = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  es: 'es-ES',
}

const localeFor = (language) => LOCALES[language] || LOCALES.en

export function formatDate(iso, language = 'en') {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(localeFor(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatDateTime(iso, language = 'en') {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(localeFor(language), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function timeAgo(iso, language = 'en') {
  if (!iso) return '—'
  const formatter = new Intl.RelativeTimeFormat(language || 'en', { numeric: 'auto' })
  const diffMs = new Date(iso).getTime() - Date.now()
  const minutes = Math.round(diffMs / 60000)
  if (Math.abs(minutes) < 60) return formatter.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return formatter.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return formatter.format(days, 'day')
  const months = Math.round(days / 30)
  return formatter.format(months, 'month')
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function formatDuration(hours) {
  if (!hours) return '—'
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  return `${days}d`
}

export const statusTone = (status) => STATUS_TONES[status] || 'pending'
