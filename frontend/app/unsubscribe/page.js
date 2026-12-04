'use client'
import { Suspense, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle, AlertCircle, MailX } from 'lucide-react'
import { api } from '@/lib/api'

export default function UnsubscribePage() {
  return (
    <Suspense fallback={null}>
      <UnsubscribeContent />
    </Suspense>
  )
}

function UnsubscribeContent() {
  const token = useSearchParams().get('token') || ''
  // Se pide un clic (no se da de baja al abrir): los filtros de correo abren los enlaces solos
  const [status, setStatus] = useState(token ? 'ready' : 'error') // ready | sending | done | error
  const [message, setMessage] = useState(token ? '' : 'This unsubscribe link is not valid.')

  const unsubscribe = async () => {
    setStatus('sending')
    try {
      await api.usuarios.bajaPromociones(token)
      setStatus('done')
    } catch (err) {
      setStatus('error')
      setMessage(err?.detail || 'Could not process the request. Please try again.')
    }
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6 py-20 bg-bg2">
      <div className="max-w-md w-full bg-white border border-borderline rounded-xl p-8 text-center shadow-sm">
        {status === 'done' ? (
          <>
            <CheckCircle className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h1 className="text-2xl font-black text-ink mb-2">You are unsubscribed</h1>
            <p className="text-ink2">You will no longer receive promotional emails from WingConcept. Order and account emails are not affected.</p>
          </>
        ) : status === 'error' ? (
          <>
            <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <h1 className="text-2xl font-black text-ink mb-2">Something went wrong</h1>
            <p className="text-ink2">{message}</p>
          </>
        ) : (
          <>
            <MailX className="w-12 h-12 text-brand mx-auto mb-4" />
            <h1 className="text-2xl font-black text-ink mb-2">Unsubscribe from promotions</h1>
            <p className="text-ink2 mb-6">Stop receiving promotional emails from WingConcept. You will still get emails about your orders and account.</p>
            <button
              type="button"
              onClick={unsubscribe}
              disabled={status === 'sending'}
              className="w-full px-5 py-3 bg-brand text-white rounded font-bold uppercase tracking-wide disabled:opacity-50">
              {status === 'sending' ? 'Processing...' : 'Unsubscribe'}
            </button>
          </>
        )}
        <Link href="/" className="inline-block mt-6 text-sm text-brand hover:underline">Back to the website</Link>
      </div>
    </div>
  )
}
