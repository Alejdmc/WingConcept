'use client'
import { useEffect, useMemo, useState } from 'react'
import { Search, Download, Send, Mail, CheckSquare, Square } from 'lucide-react'
import { api } from '@/lib/api'
import ImageUploadField from '@/components/admin/ImageUploadField'

const PAGE_SIZE = 50

const SUBSCRIPTION_FILTERS = [
  { value: '', label: 'All customers' },
  { value: 'true', label: 'Subscribed to promotions' },
  { value: 'false', label: 'Unsubscribed' },
]

const EMPTY_EMAIL = {
  asunto: '',
  titulo: '',
  mensaje: '',
  boton_texto: '',
  boton_url: '',
  imagen_url: '',
}

function formatDate(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
  } catch {
    return value
  }
}

function csvCell(value) {
  const text = String(value ?? '')
  // Evita que Excel interprete el texto como fórmula
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([])
  const [total, setTotal] = useState(0)
  const [totalSubscribed, setTotalSubscribed] = useState(0)
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(0)
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [subscription, setSubscription] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(() => new Map()) // id → customer
  const [exporting, setExporting] = useState(false)

  const [email, setEmail] = useState(EMPTY_EMAIL)
  const [audience, setAudience] = useState('todos')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  const [sendMessage, setSendMessage] = useState('')

  const filters = useMemo(() => ({
    buscar: appliedSearch.trim() || undefined,
    suscritos: subscription || undefined,
  }), [appliedSearch, subscription])

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.admin.clientes({ ...filters, pagina, por_pagina: PAGE_SIZE })
      setCustomers(data.items || [])
      setTotal(data.total || 0)
      setTotalSubscribed(data.total_suscritos || 0)
      setPaginas(data.paginas || 0)
    } catch (err) {
      setError(err?.detail || 'Could not load customers.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [filters, pagina])

  const applySearch = (e) => {
    e.preventDefault()
    setPagina(1)
    setAppliedSearch(search)
  }

  const toggleOne = (customer) => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(customer.id)) next.delete(customer.id)
      else next.set(customer.id, customer)
      return next
    })
  }

  const selectable = customers.filter((c) => c.acepta_promociones)
  const allPageSelected = selectable.length > 0 && selectable.every((c) => selected.has(c.id))

  const togglePage = () => {
    setSelected((prev) => {
      const next = new Map(prev)
      if (allPageSelected) selectable.forEach((c) => next.delete(c.id))
      else selectable.forEach((c) => next.set(c.id, c))
      return next
    })
  }

  const exportCsv = async () => {
    setExporting(true)
    setError('')
    try {
      const rows = []
      let page = 1
      let pages = 1
      while (page <= pages) {
        const data = await api.admin.clientes({ ...filters, pagina: page, por_pagina: 200 })
        rows.push(...(data.items || []))
        pages = data.paginas || 1
        page += 1
      }
      const header = ['First name', 'Last name', 'Email', 'Phone', 'Email verified', 'Subscribed to promotions', 'Orders', 'Registered']
      const lines = [header, ...rows.map((c) => [
        c.nombre, c.apellido, c.email, c.telefono || '', c.email_verificado ? 'yes' : 'no',
        c.acepta_promociones ? 'yes' : 'no', c.pedidos ?? 0, c.created_at ? c.created_at.slice(0, 10) : '',
      ])].map((r) => r.map(csvCell).join(','))
      const blob = new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `wingconcept-customers-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err?.detail || 'Could not export customers.')
    } finally {
      setExporting(false)
    }
  }

  const setField = (key, value) => setEmail((prev) => ({ ...prev, [key]: value }))

  const recipientsLabel = audience === 'todos'
    ? `all ${totalSubscribed} subscribed customer${totalSubscribed !== 1 ? 's' : ''}`
    : `${selected.size} selected customer${selected.size !== 1 ? 's' : ''}`

  const send = async (mode) => {
    setSendError('')
    setSendMessage('')
    if (email.asunto.trim().length < 3) return setSendError('Write a subject (at least 3 characters).')
    if (!email.mensaje.trim()) return setSendError('Write the message.')
    if (email.boton_texto.trim() && !email.boton_url.trim()) return setSendError('Add the button link, or leave the button text empty.')
    if (email.boton_url.trim() && !/^https:\/\//i.test(email.boton_url.trim())) return setSendError('The button link must start with https://')
    if (mode !== 'prueba' && audience === 'seleccionados' && selected.size === 0) {
      return setSendError('Select at least one customer in the list, or choose "All subscribed customers".')
    }
    if (mode !== 'prueba' && !confirm(`Send "${email.asunto.trim()}" to ${recipientsLabel}? This cannot be undone.`)) return

    setSending(true)
    try {
      const destinatarios = mode === 'prueba' ? 'prueba' : audience
      const res = await api.admin.enviarPromocion({
        asunto: email.asunto.trim(),
        titulo: email.titulo.trim() || null,
        mensaje: email.mensaje,
        boton_texto: email.boton_texto.trim() || null,
        boton_url: email.boton_url.trim() || null,
        imagen_url: email.imagen_url || null,
        destinatarios,
        usuario_ids: destinatarios === 'seleccionados' ? [...selected.keys()] : null,
      })
      if (mode === 'prueba') {
        setSendMessage(res.enviados ? 'Test email sent to your admin email address.' : 'The test email could not be sent.')
      } else {
        const parts = [`${res.enviados} of ${res.destinatarios} emails sent.`]
        if (res.fallidos) parts.push(`${res.fallidos} failed.`)
        if (res.omitidos) parts.push(`${res.omitidos} skipped (unsubscribed).`)
        setSendMessage(parts.join(' '))
        if (res.enviados) {
          setEmail(EMPTY_EMAIL)
          setSelected(new Map())
        }
      }
    } catch (err) {
      setSendError(err?.detail || 'Could not send the email.')
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-black text-ink">Customers &amp; email</h1>
          <p className="text-ink2 mt-2 max-w-2xl">
            Registered customers and promotional emails. Every email includes an unsubscribe link; customers who unsubscribe are never emailed again.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={exporting || total === 0}
          className="inline-flex items-center gap-2 px-4 py-2 border border-borderline rounded font-semibold text-sm hover:border-brand disabled:opacity-50 shrink-0">
          <Download className="w-4 h-4" /> {exporting ? 'Exporting...' : 'Export CSV'}
        </button>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white border border-borderline rounded-lg p-4">
          <p className="text-xs uppercase tracking-wide text-ink2 font-bold">Customers (this filter)</p>
          <p className="text-2xl font-black text-ink">{total}</p>
        </div>
        <div className="bg-white border border-borderline rounded-lg p-4">
          <p className="text-xs uppercase tracking-wide text-ink2 font-bold">Subscribed to promotions</p>
          <p className="text-2xl font-black text-ink">{totalSubscribed}</p>
        </div>
        <div className="bg-white border border-borderline rounded-lg p-4">
          <p className="text-xs uppercase tracking-wide text-ink2 font-bold">Selected</p>
          <p className="text-2xl font-black text-brand">{selected.size}</p>
        </div>
      </div>

      {/* Componer correo */}
      <div className="bg-white border border-borderline rounded-xl p-6 mb-8">
        <h2 className="text-xl font-black text-ink flex items-center gap-2 mb-4"><Mail className="w-5 h-5" /> Send a promotional email</h2>
        {sendMessage && <div className="mb-4 p-4 rounded bg-green-100 text-green-700">{sendMessage}</div>}
        {sendError && <div className="mb-4 p-4 rounded bg-red-100 text-red-700">{sendError}</div>}

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-1">Subject *</label>
            <input value={email.asunto} maxLength={150} onChange={(e) => setField('asunto', e.target.value)} className="w-full p-2 border rounded" placeholder="Black Friday: 10% off accessories" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Title inside the email</label>
            <input value={email.titulo} maxLength={150} onChange={(e) => setField('titulo', e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold mb-1">Message *</label>
            <textarea value={email.mensaje} maxLength={5000} onChange={(e) => setField('mensaje', e.target.value)} rows={7} className="w-full p-2 border rounded" placeholder={'Leave an empty line between paragraphs.\nEach email starts with "Hi <first name>,".'} />
            <p className="text-xs text-ink2 mt-1">{email.mensaje.length}/5000 — plain text; an empty line starts a new paragraph.</p>
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Button text (optional)</label>
            <input value={email.boton_texto} maxLength={60} onChange={(e) => setField('boton_texto', e.target.value)} className="w-full p-2 border rounded" placeholder="Shop now" />
          </div>
          <div>
            <label className="block text-sm font-semibold mb-1">Button link</label>
            <input value={email.boton_url} maxLength={500} onChange={(e) => setField('boton_url', e.target.value)} className="w-full p-2 border rounded" placeholder="https://wingconcept.com/parts" />
          </div>
          <div className="md:col-span-2">
            <ImageUploadField
              images={email.imagen_url ? [email.imagen_url] : []}
              onChange={(urls) => setField('imagen_url', urls[0] || '')}
              label="Image at the top (optional)"
              maxImages={1}
            />
          </div>
        </div>

        <div className="mt-6 border-t border-borderline pt-4">
          <p className="text-sm font-semibold mb-2">Send to</p>
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 mb-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="audience" checked={audience === 'todos'} onChange={() => setAudience('todos')} />
              All subscribed customers ({totalSubscribed})
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="audience" checked={audience === 'seleccionados'} onChange={() => setAudience('seleccionados')} />
              Only the customers selected below ({selected.size})
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => send('prueba')} disabled={sending} className="inline-flex items-center gap-2 px-4 py-2 border border-borderline rounded font-semibold text-sm hover:border-brand disabled:opacity-50">
              <Mail className="w-4 h-4" /> Send me a test
            </button>
            <button type="button" onClick={() => send('real')} disabled={sending} className="inline-flex items-center gap-2 px-5 py-2 bg-brand text-white rounded font-semibold text-sm disabled:opacity-50">
              <Send className="w-4 h-4" /> {sending ? 'Sending...' : `Send to ${recipientsLabel}`}
            </button>
          </div>
        </div>
      </div>

      {/* Lista de clientes */}
      <form onSubmit={applySearch} className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email" className="w-full pl-9 p-2 border rounded" />
        </div>
        <select value={subscription} onChange={(e) => { setPagina(1); setSubscription(e.target.value) }} className="p-2 border rounded">
          {SUBSCRIPTION_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <button type="submit" className="px-4 py-2 bg-ink text-white rounded font-semibold text-sm">Search</button>
      </form>

      {error && <div className="mb-4 p-4 rounded bg-red-100 text-red-700">{error}</div>}

      <div className="bg-white border border-borderline rounded-lg overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-bg2">
            <tr>
              <th className="text-left py-3 px-4 w-10">
                <button type="button" onClick={togglePage} disabled={selectable.length === 0} title={allPageSelected ? 'Unselect this page' : 'Select this page'} aria-label="Select all on this page" className="disabled:opacity-30">
                  {allPageSelected ? <CheckSquare className="w-4 h-4 text-brand" /> : <Square className="w-4 h-4" />}
                </button>
              </th>
              <th className="text-left py-3 px-4 font-semibold">Name</th>
              <th className="text-left py-3 px-4 font-semibold">Email</th>
              <th className="text-left py-3 px-4 font-semibold">Phone</th>
              <th className="text-left py-3 px-4 font-semibold">Orders</th>
              <th className="text-left py-3 px-4 font-semibold">Promotions</th>
              <th className="text-left py-3 px-4 font-semibold">Registered</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="py-8 text-center text-ink2">Loading...</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan="7" className="py-8 text-center text-ink2">No customers found.</td></tr>
            ) : customers.map((c) => (
              <tr key={c.id} className="border-t border-borderline hover:bg-bg2">
                <td className="py-3 px-4">
                  <input
                    type="checkbox"
                    checked={selected.has(c.id)}
                    disabled={!c.acepta_promociones}
                    onChange={() => toggleOne(c)}
                    title={c.acepta_promociones ? 'Select' : 'Unsubscribed from promotions'}
                    aria-label={`Select ${c.email}`}
                  />
                </td>
                <td className="py-3 px-4 font-semibold">{c.nombre} {c.apellido}</td>
                <td className="py-3 px-4">
                  {c.email}
                  {!c.email_verificado && <span className="ml-2 text-xs text-ink2">(not verified)</span>}
                </td>
                <td className="py-3 px-4 text-ink2">{c.telefono || '—'}</td>
                <td className="py-3 px-4">{c.pedidos}</td>
                <td className="py-3 px-4">
                  <span className={`px-2 py-1 rounded text-xs font-bold ${c.acepta_promociones ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                    {c.acepta_promociones ? 'Subscribed' : 'Unsubscribed'}
                  </span>
                </td>
                <td className="py-3 px-4 text-ink2">{formatDate(c.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {paginas > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm">
          <span className="text-ink2">Page {pagina} of {paginas}</span>
          <div className="flex gap-2">
            <button type="button" disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)} className="px-3 py-1.5 border rounded disabled:opacity-40">Previous</button>
            <button type="button" disabled={pagina >= paginas} onClick={() => setPagina((p) => p + 1)} className="px-3 py-1.5 border rounded disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </div>
  )
}
