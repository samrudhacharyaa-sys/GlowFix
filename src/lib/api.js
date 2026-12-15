const TOKEN_KEY = 'glowfix.token'

/*
 * In production the Vite app is served by Vercel and the Express API by Render
 * (https://glowfix-api.onrender.com), so every request needs the absolute API
 * origin. Set VITE_API_URL in the Vercel project to point at your API; if it is
 * missing in a production build, the Render service from render.yaml is used so
 * requests never fall through to the Vercel domain (which answers /api with 404).
 * During local development it is left empty and the Vite proxy answers /api.
 */
const PRODUCTION_API_URL = 'https://glowfix-api.onrender.com'

function isLocalHost(host) {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  )
}

function readApiBase() {
  const raw = String(import.meta.env.VITE_API_URL || '').trim()
  let base = ''
  if (/^https?:\/\//i.test(raw)) {
    try {
      const host = new URL(raw).hostname.toLowerCase()
      // A localhost value left in a production build is ignored on purpose.
      if (!(import.meta.env.PROD && isLocalHost(host))) base = raw
    } catch {
      base = ''
    }
  }
  if (!base && import.meta.env.PROD) base = PRODUCTION_API_URL
  // Accept both https://host and https://host/api (with or without a slash).
  return base.replace(/\/+$/, '').replace(/\/api$/i, '')
}

const API_BASE_URL = readApiBase()

export const apiBaseUrl = API_BASE_URL

/** Turns a server path such as /uploads/… into a URL that works cross-origin. */
export function assetUrl(path) {
  const value = String(path || '')
  if (!value || /^(https?:|blob:|data:)/i.test(value)) return value
  return `${API_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`
}

export class ApiError extends Error {
  constructor(message, { status, errors } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors || {}
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)

export const setToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

/**
 * Calls the GlowFix REST API. Pass `form` (FormData) for multipart uploads.
 */
export async function api(path, { method = 'GET', body, form, signal } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let payload
  if (form) {
    payload = form
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      body: payload,
      signal,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Could not reach the GlowFix service. Check your connection and try again.')
  }

  const isJson = response.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await response.json().catch(() => null) : null

  if (!response.ok) {
    const error = new ApiError(data?.message || `Request failed (${response.status})`, {
      status: response.status,
      errors: data?.errors,
    })
    // Keep extra server flags, e.g. twoFactorRequired on a staff sign-in.
    error.data = data
    throw error
  }

  return data
}

export const apiGet = (path, options) => api(path, options)
export const apiPost = (path, body) => api(path, { method: 'POST', body })
export const apiPatch = (path, body) => api(path, { method: 'PATCH', body })
export const apiDelete = (path) => api(path, { method: 'DELETE' })
