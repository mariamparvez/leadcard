import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Phone } from 'lucide-react'
import type { Lead } from '../services/types'

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="26" fill="#FC413D" />
      <path d="M23 24h36l22 22v26a8 8 0 0 1-8 8H23a8 8 0 0 1-8-8V32a8 8 0 0 1 8-8z" fill="#fff" />
      <path d="M59 24v14a8 8 0 0 0 8 8h14z" fill="#FFD23F" />
      <rect x="26" y="45" width="22" height="8" rx="4" fill="#1A1414" />
      <rect x="26" y="59" width="36" height="8" rx="4" fill="#FC413D" />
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
