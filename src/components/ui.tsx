import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Phone } from 'lucide-react'
import type { Lead } from '../services/types'

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#FC413D" />
      <rect x="6.5" y="9" width="19" height="13" rx="2.5" fill="#fff" transform="rotate(-8 16 15.5)" />
      <circle cx="12.6" cy="15.4" r="2.6" fill="#FC413D" />
      <rect x="16.6" y="13.3" width="6" height="1.8" rx=".9" fill="#FC413D" transform="rotate(-8 16 15.5)" />
      <rect x="16.6" y="16.6" width="4" height="1.8" rx=".9" fill="#FFDD3C" transform="rotate(-8 16 15.5)" />
    </svg>
  )
}

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="brand" aria-label="LeadCard home">
      <LogoMark />
      <span className="brand-word">leadcard</span>
    </Link>
  )
}

export function GoogleG({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M21.8 10.2H12v3.9h5.6c-.5 2.6-2.7 4.4-5.6 4.4a6.5 6.5 0 1 1 4.2-11.4l2.9-2.9A10.5 10.5 0 1 0 22.5 12c0-.6-.1-1.2-.2-1.8z" />
    </svg>
  )
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?'
}

export function Avatar({ lead, size }: { lead: Pick<Lead, 'name' | 'selfie'>; size?: 'lg' }) {
  return (
    <div className={`avatar ${size ?? ''}`}>
      {lead.selfie ? <img src={lead.selfie} alt={`Selfie with ${lead.name}`} /> : initials(lead.name)}
    </div>
  )
}

export function LeadRow({ lead }: { lead: Lead }) {
  const time = new Date(lead.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return (
    <div className={`lead ${lead.priority ? 'hot' : ''} ${lead.called ? 'called' : ''}`}>
      <Avatar lead={lead} />
      <Link to={`/app/leads/${lead.id}`} className="grow" style={{ textDecoration: 'none' }}>
        <b>{lead.name || 'Unnamed lead'}</b>
        <div className="sub">{[lead.role, lead.company].filter(Boolean).join(', ')}</div>
        <div className="time">{lead.called ? `Called · met ${time}` : `Met ${time}`}</div>
      </Link>
      {lead.phone && (
        <a href={`tel:${lead.phone.replace(/\s/g, '')}`} className={`call-btn ${lead.priority ? '' : 'quiet'}`} aria-label={`Call ${lead.name}`}>
          <Phone size={20} />
        </a>
      )}
    </div>
  )
}

/* Toasts */
const ToastCtx = createContext<(msg: string) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && <div className="toast" role="status">{msg}</div>}
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)
