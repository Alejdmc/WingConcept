function getApiBase() {
  if (typeof window !== 'undefined') {
    // Dev: mismo origen vía rewrite de Next.js (uploads multipart sin CORS)
    if (process.env.NODE_ENV === 'development') {
      return ''
    }
    if (process.env.NEXT_PUBLIC_API_URL) {
      return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '')
    }
    return ''
  }
  return (
    process.env.INTERNAL_API_URL ||
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
    'http://localhost:8000'
  )
}

function apiUrl(path = '') {
  const base = getApiBase()
  return `${base}/api/v1${path}`
}

export { apiUrl, getApiBase }

const PUBLIC_PATHS = new Set([
  '/auth/login',
  '/auth/register',
  '/auth/recuperar',
  '/auth/reset-password',
  '/auth/refresh',
  '/auth/resend-verification',
  '/manuals',
  '/contenidos/adventure',
  '/contenidos/shows',
  '/contenidos/events',
  '/contenidos/news',
  '/contenidos/manuals',
  '/dealers',
  '/contact',
  '/productos',
  '/cms',
  '/usuarios/promociones/baja',
])

const PROTECTED_PREFIXES = ['/checkout', '/orders', '/cuenta', '/admin']

function isProtectedPage(pathname) {
  if (!pathname) return false
  return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
}

function isPublicPath(path) {
  const base = path.split('?')[0]
  if (PUBLIC_PATHS.has(base)) return true
  if (base.startsWith('/auth/verify-email')) return true
  if (base.startsWith('/productos')) return true
  if (base.startsWith('/cms')) return true
  return false
}

function getSessionId() {
  if (typeof window === 'undefined') return null
  let sessionId = localStorage.getItem('session_id')
  if (!sessionId) {
    sessionId = crypto.randomUUID()
    localStorage.setItem('session_id', sessionId)
  }
  document.cookie = `session_id=${sessionId}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`
  return sessionId
}

function clearSessionAndRedirect() {
  if (typeof window === 'undefined') return
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
  localStorage.removeItem('user')
  document.cookie = 'access_token=; path=/; max-age=0'
  document.cookie = 'refresh_token=; path=/; max-age=0'
  document.cookie = 'user=; path=/; max-age=0'
  const path = window.location.pathname
  if (path.startsWith('/login') || path.startsWith('/register') || path.includes('forgot-password')) {
    return
  }
  if (!isProtectedPage(path)) {
    return
  }
  window.location.href = '/login?session_expired=true'
}

async function parseErrorResponse(res) {
  const fallbackByStatus = {
    402: 'Payment could not be processed. Please try again or use another card.',
    413: 'File too large. Photos must be under 8 MB (admin uploads: 10 MB).',
    429: 'Too many requests. Please wait a moment and try again.',
    500: 'Service temporarily unavailable. Please try again in a moment.',
    502: 'Payment service is temporarily unavailable. Please try again.',
    503: 'Service temporarily unavailable. Please try again in a moment.',
    504: 'Payment request timed out. Please try again.',
  }

  try {
    const data = await res.json()
    const detail = data?.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail.map((item) => item?.msg || item?.message || String(item)).join(', ')
    }
    return data?.message || fallbackByStatus[res.status] || `Error ${res.status}`
  } catch {
    return fallbackByStatus[res.status] || `Error ${res.status}`
  }
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, String(value))
    }
  })
  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

const RETRYABLE_STATUSES = new Set([429, 502, 503, 504])
const MAX_GET_ATTEMPTS = 3

/** Coordinates a single availability probe so parallel hooks don't spam the proxy. */
let backendReachable = true
let backendProbe = null

export function isBackendUnavailable() {
  return !backendReachable
}

export function resetBackendAvailability() {
  backendReachable = true
  backendProbe = null
}

function probeBackendOnce() {
  if (typeof window === 'undefined') return Promise.resolve(true)
  if (!backendReachable) return Promise.resolve(false)
  if (backendProbe) return backendProbe

  backendProbe = fetch(apiUrl('/productos/destacados'), {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  })
    .then((res) => {
      backendReachable = res.ok || res.status < 500
      return backendReachable
    })
    .catch(() => {
      backendReachable = false
      return false
    })

  return backendProbe
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function request(path, options = {}, attempt = 0) {
  const { skipAuth = false, skipProbe = false, headers: extraHeaders, ...fetchOptions } = options
  const isPublic = skipAuth || isPublicPath(path)
  const token = !isPublic && typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  const sessionId = getSessionId()
  const method = (fetchOptions.method || 'GET').toUpperCase()

  if (method === 'GET' && !skipProbe && typeof window !== 'undefined' && attempt === 0) {
    const available = await probeBackendOnce()
    if (!available) {
      throw { status: 0, offline: true, detail: 'Backend unavailable — using local fallbacks.' }
    }
  }

  const maxAttempts = method === 'GET' && isPublic ? 1 : method === 'GET' ? MAX_GET_ATTEMPTS : 1

  let res
  try {
    res = await fetch(apiUrl(path), {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(sessionId && { 'X-Session-ID': sessionId }),
        ...extraHeaders,
      },
      ...fetchOptions,
    })
  } catch {
    backendReachable = false
    backendProbe = Promise.resolve(false)
    if (attempt + 1 < maxAttempts) {
      await sleep(350 * (attempt + 1))
      return request(path, options, attempt + 1)
    }
    throw {
      status: 0,
      offline: true,
      detail: `Cannot reach the API${getApiBase() ? ` at ${getApiBase()}` : ''}. Make sure the backend is running on port 8000.`,
    }
  }

  backendReachable = true

  if (RETRYABLE_STATUSES.has(res.status) && attempt + 1 < maxAttempts) {
    await sleep(350 * (attempt + 1))
    return request(path, options, attempt + 1)
  }

  if (res.status === 401 && !isPublic && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('refresh_token')
    if (path !== '/auth/refresh') {
      try {
        const refreshRes = await fetch(apiUrl('/auth/refresh'), {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
        })
        if (refreshRes.ok) {
          const r = await refreshRes.json()
          if (r.access_token) {
            localStorage.setItem('access_token', r.access_token)
            if (r.refresh_token) localStorage.setItem('refresh_token', r.refresh_token)
            const retry = await fetch(apiUrl(path), {
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${r.access_token}`,
                ...(sessionId && { 'X-Session-ID': sessionId }),
                ...extraHeaders,
              },
              ...fetchOptions,
            })
            if (retry.status === 401) {
              clearSessionAndRedirect()
              throw { status: 401, detail: 'Session expired' }
            }
            if (!retry.ok) {
              throw { status: retry.status, detail: await parseErrorResponse(retry) }
            }
            return retry.status === 204 ? null : retry.json()
          }
        }
        clearSessionAndRedirect()
        throw { status: 401, detail: 'Session expired' }
      } catch (e) {
        // Error normal de la petición reintentada (422, 404, 409…): no cerrar la sesión
        if (e?.status && e.status !== 401) throw e
        if (e?.detail !== 'Session expired') clearSessionAndRedirect()
        throw { status: 401, detail: 'Session expired' }
      }
    }
  }

  if (!res.ok) {
    throw { status: res.status, detail: await parseErrorResponse(res) }
  }
  return res.status === 204 ? null : res.json()
}

async function uploadRequest(path, file, extraFields = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  const sessionId = getSessionId()

  const doUpload = async (authToken) => fetch(apiUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: {
      ...(authToken && { Authorization: `Bearer ${authToken}` }),
      ...(sessionId && { 'X-Session-ID': sessionId }),
    },
    body: (() => {
      const formData = new FormData()
      formData.append('file', file)
      Object.entries(extraFields).forEach(([key, value]) => {
        if (value != null && value !== '') formData.append(key, String(value))
      })
      return formData
    })(),
  })

  let res
  try {
    res = await doUpload(token)
  } catch {
    throw {
      status: 0,
      detail: `Cannot reach the API${getApiBase() ? ` at ${getApiBase()}` : ''}. Make sure the backend is running on port 8000.`,
    }
  }

  if (res.status === 401 && typeof window !== 'undefined') {
    const refreshToken = localStorage.getItem('refresh_token')
    try {
      const refreshRes = await fetch(apiUrl('/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
      })
      if (refreshRes.ok) {
        const r = await refreshRes.json()
        if (r.access_token) {
          localStorage.setItem('access_token', r.access_token)
          if (r.refresh_token) localStorage.setItem('refresh_token', r.refresh_token)
          res = await doUpload(r.access_token)
        }
      }
    } catch {
      // fall through
    }
  }

  if (!res.ok) {
    throw { status: res.status, detail: await parseErrorResponse(res) }
  }
  return res.json()
}

export const api = {
  auth: {
    login: (data) => request('/auth/login', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    register: (data) => request('/auth/register', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    refresh: (data) => request('/auth/refresh', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    me: () => request('/auth/me'),
    verifyEmail: (token) =>
      request('/auth/verify-email', { method: 'POST', body: JSON.stringify({ token }), skipAuth: true }),
    resendVerificationEmail: (email) =>
      request('/auth/resend-verification', { method: 'POST', body: JSON.stringify({ email }), skipAuth: true }),
    logout: () => request('/auth/logout', { method: 'POST' }),
    forgotPassword: (email, captchaToken = '') =>
      request('/auth/recuperar', { method: 'POST', body: JSON.stringify({ email, captchaToken }), skipAuth: true }),
    resetPassword: (data) =>
      request('/auth/reset-password', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    acceptAdminInvite: (data) =>
      request('/auth/accept-admin-invite', { method: 'POST', body: JSON.stringify(data) }),
  },

  clearance: {
    list: (params = {}) => request(`/clearance${buildQuery(params)}`, { skipAuth: true }),
    get: (id) => request(`/clearance/${id}`, { skipAuth: true }),
    mine: () => request('/clearance/mine'),
    create: (data) => request('/clearance', { method: 'POST', body: JSON.stringify(data) }),
    update: (id, data) => request(`/clearance/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    remove: (id) => request(`/clearance/${id}`, { method: 'DELETE' }),
    uploadPhoto: (file) => uploadRequest('/clearance/imagenes', file),
    adminList: (params = {}) => request(`/clearance/admin/all${buildQuery(params)}`),
    adminSetStatus: (id, estado) =>
      request(`/clearance/admin/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }),
  },

  contact: {
    send: (data) =>
      request('/contact', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    eventRegistration: (data) =>
      request('/contact/events', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
    quote: (data) =>
      request('/contact/quote', { method: 'POST', body: JSON.stringify(data), skipAuth: true }),
  },

  carrito: {
    obtener: () => request('/carrito', { skipProbe: true }),
    agregar: (data) => request('/carrito/items', { method: 'POST', body: JSON.stringify(data), skipProbe: true }),
    actualizar: (itemId, cantidad) => request(`/carrito/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ cantidad }), skipProbe: true }),
    eliminar: (itemId) => request(`/carrito/items/${itemId}`, { method: 'DELETE', skipProbe: true }),
    vaciar: () => request('/carrito', { method: 'DELETE', skipProbe: true }),
    merge: () => request('/carrito/merge', { method: 'POST', skipProbe: true }),
  },

  configurador: {
    guardar: (data) => request('/configurador', { method: 'POST', body: JSON.stringify(data) }),
    obtener: (configId) => request(`/configurador/${configId}`),
    miConfiguraciones: () => request('/configurador'),
  },

  productos: {
    destacados: () => request('/productos/destacados', { skipAuth: true, skipProbe: true }),
    obtener: async (slug) => {
      const { resolveProductSlug } = await import('./productSlugs')
      const canonical = resolveProductSlug(slug)
      try {
        return await request(`/productos/${encodeURIComponent(canonical)}`, { skipAuth: true, skipProbe: true })
      } catch (err) {
        if (canonical !== slug && err?.status === 404) {
          return request(`/productos/${encodeURIComponent(slug)}`, { skipAuth: true, skipProbe: true })
        }
        throw err
      }
    },
    listar: (params = {}) => request(`/productos${buildQuery(params)}`, { skipAuth: true, skipProbe: true }),
  },

  admin: {
    stats: () => request('/admin/stats'),
    stockAlertas: () => request('/admin/stock/alertas'),
    productos: (params = {}) => request(`/admin/productos${buildQuery(params)}`),
    obtenerProducto: (productoId) => request(`/admin/productos/${productoId}`),
    crearProducto: (data) => request('/admin/productos', { method: 'POST', body: JSON.stringify(data) }),
    actualizarProducto: (productoId, data) => request(`/admin/productos/${productoId}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarProducto: (productoId) => request(`/admin/productos/${productoId}`, { method: 'DELETE' }),
    borrarProductoDefinitivo: (productoId) =>
      request(`/admin/productos/${productoId}?permanente=true`, { method: 'DELETE' }),
    crearVariante: (productoId, data) => request(`/admin/productos/${productoId}/variantes`, { method: 'POST', body: JSON.stringify(data) }),
    actualizarStock: (varianteId, data) => request(`/admin/variantes/${varianteId}/stock`, { method: 'PATCH', body: JSON.stringify(data) }),
    ordenes: (params = {}) => request(`/admin/ordenes${buildQuery(params)}`),
    obtenerOrden: async (ordenId) => {
      try {
        return await request(`/admin/ordenes/${ordenId}`)
      } catch (err) {
        // Backends sin GET admin aún pueden servir detalle vía /ordenes/{id}
        if (err?.status === 404 || err?.status === 405) {
          return request(`/ordenes/${ordenId}`)
        }
        throw err
      }
    },
    actualizarOrden: (ordenId, data) => request(`/admin/ordenes/${ordenId}`, { method: 'PUT', body: JSON.stringify(data) }),
    contenidos: (params = {}) => request(`/admin/contenidos${buildQuery(params)}`),
    obtenerContenido: (contenidoId) => request(`/admin/contenidos/${contenidoId}`),
    crearContenido: (data) => request('/admin/contenidos', { method: 'POST', body: JSON.stringify(data) }),
    actualizarContenido: (contenidoId, data) => request(`/admin/contenidos/${contenidoId}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarContenido: (contenidoId, permanente = false) =>
      request(`/admin/contenidos/${contenidoId}${permanente ? '?permanente=true' : ''}`, { method: 'DELETE' }),
    usuarios: (params = {}) => request(`/admin/usuarios${buildQuery(params)}`),
    clientes: (params = {}) => request(`/admin/clientes${buildQuery(params)}`),
    enviarPromocion: (data) => request('/admin/clientes/promocion', { method: 'POST', body: JSON.stringify(data) }),
    actualizarUsuario: (usuarioId, data) => request(`/admin/usuarios/${usuarioId}`, { method: 'PUT', body: JSON.stringify(data) }),
    cambiarRolUsuario: (usuarioId, rol) => request(`/admin/usuarios/${usuarioId}/rol`, { method: 'PATCH', body: JSON.stringify({ rol }) }),
    crearInvitacion: (email) =>
      request('/admin/invitaciones', { method: 'POST', body: JSON.stringify({ email }) }),
    listarInvitaciones: (params = {}) => request(`/admin/invitaciones${buildQuery(params)}`),
    revocarInvitacion: (invitacionId) =>
      request(`/admin/invitaciones/${invitacionId}`, { method: 'DELETE' }),
    cupones: (params = {}) => request(`/admin/cupones${buildQuery(params)}`),
    crearCupon: (data) => request('/admin/cupones', { method: 'POST', body: JSON.stringify(data) }),
    dealers: (params = {}) => request(`/admin/dealers${buildQuery(params)}`),
    obtenerDealer: (dealerId) => request(`/admin/dealers/${dealerId}`),
    crearDealer: (data) => request('/admin/dealers', { method: 'POST', body: JSON.stringify(data) }),
    actualizarDealer: (dealerId, data) => request(`/admin/dealers/${dealerId}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarDealer: (dealerId, permanente = false) =>
      request(`/admin/dealers/${dealerId}${permanente ? '?permanente=true' : ''}`, { method: 'DELETE' }),
    manuals: (params = {}) => request(`/admin/manuals${buildQuery(params)}`),
    obtenerManual: (manualId) => request(`/admin/manuals/${manualId}`),
    crearManual: (data) => request('/admin/manuals', { method: 'POST', body: JSON.stringify(data) }),
    actualizarManual: (manualId, data) => request(`/admin/manuals/${manualId}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarManual: (manualId, permanente = false) =>
      request(`/admin/manuals/${manualId}${permanente ? '?permanente=true' : ''}`, { method: 'DELETE' }),
    uploadManual: (file) => uploadRequest('/admin/uploads/manual', file),
    uploadImagen: (file, productoId = null) =>
      uploadRequest('/admin/uploads/imagen', file, productoId ? { producto_id: productoId } : {}),
    actualizarVariante: (varianteId, data) =>
      request(`/admin/variantes/${varianteId}/stock`, { method: 'PATCH', body: JSON.stringify(data) }),
    configuradorOpciones: (params = {}) => request(`/admin/configurador-opciones${buildQuery(params)}`),
    crearConfiguradorOpcion: (data) =>
      request('/admin/configurador-opciones', { method: 'POST', body: JSON.stringify(data) }),
    actualizarConfiguradorOpcion: (id, data) =>
      request(`/admin/configurador-opciones/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarConfiguradorOpcion: (id, permanente = false) =>
      request(`/admin/configurador-opciones/${id}${permanente ? '?permanente=true' : ''}`, { method: 'DELETE' }),
    siteBlocks: (params = {}) => request(`/admin/site-blocks${buildQuery(params)}`),
    crearSiteBlock: (data) =>
      request('/admin/site-blocks', { method: 'POST', body: JSON.stringify(data) }),
    actualizarSiteBlock: (id, data) =>
      request(`/admin/site-blocks/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    eliminarSiteBlock: (id) =>
      request(`/admin/site-blocks/${id}`, { method: 'DELETE' }),
  },
  contenidos: {
    adventure: () => request('/contenidos/adventure', { skipAuth: true }),
    shows: () => request('/contenidos/shows', { skipAuth: true }),
    events: () => request('/contenidos/events', { skipAuth: true }),
    news: () => request('/contenidos/news', { skipAuth: true }),
    manuals: () => request('/contenidos/manuals', { skipAuth: true }),
  },
  dealers: {
    list: () => request('/dealers', { skipAuth: true }),
  },
  manuals: {
    list: () => request('/manuals', { skipAuth: true }),
    downloadUrl: (manualId) => apiUrl(`/manuals/${manualId}/download`),
  },
  ordenes: {
    crear: (data) => request('/ordenes', { method: 'POST', body: JSON.stringify(data) }),
    listar: (params = {}) => request(`/ordenes${buildQuery(params)}`),
    detalle: (ordenId) => request(`/ordenes/${ordenId}`),
    actualizar: (ordenId, data) => request(`/ordenes/${ordenId}`, { method: 'PUT', body: JSON.stringify(data) }),
  },
  cupones: {
    validar: (codigo, subtotal) =>
      request(`/cupones/validar${buildQuery({ subtotal })}`, {
        method: 'POST',
        body: JSON.stringify({ codigo }),
      }),
  },
  pagos: {
    checkout: (data) => request('/pagos/checkout', { method: 'POST', body: JSON.stringify(data) }),
    confirmarSesion: (sessionId) =>
      request('/pagos/confirm-session', {
        method: 'POST',
        body: JSON.stringify({ session_id: sessionId }),
      }),
  },
  cms: {
    site: (seccion) =>
      request(`/cms/site${seccion ? buildQuery({ seccion }) : ''}`, { skipAuth: true }),
    configurador: (productoId) =>
      request(`/cms/configurador/${productoId}`, { skipAuth: true, skipProbe: true }),
  },
  usuarios: {
    bajaPromociones: (token) =>
      request('/usuarios/promociones/baja', { method: 'POST', body: JSON.stringify({ token }) }),
    perfil: () => request('/usuarios/me'),
    actualizarPerfil: (data) => request('/usuarios/me', { method: 'PUT', body: JSON.stringify(data) }),
    cambiarPassword: (data) => request('/usuarios/me/password', { method: 'PUT', body: JSON.stringify(data) }),
    cupones: () => request('/usuarios/me/cupones'),
    obtener: (userId) => request(userId ? `/usuarios/${userId}` : '/usuarios/me'),
    actualizar: (userId, data) => request(userId ? `/usuarios/${userId}` : '/usuarios/me', { method: 'PUT', body: JSON.stringify(data) }),
    direcciones: (userId) => request(userId ? `/usuarios/${userId}/direcciones` : '/usuarios/me/direcciones'),
    crearDireccion: (data) => request('/usuarios/me/direcciones', { method: 'POST', body: JSON.stringify(data) }),
  },
}