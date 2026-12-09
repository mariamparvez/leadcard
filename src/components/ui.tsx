import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Phone } from 'lucide-react'
import type { Lead } from '../services/types'

export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" rx="24" fill="#FC413D" />
      <path d="M21 17h11v66H21zM67 17h11v66H51a13 13 0 0 1-13-13V55a13 13 0 0 1 13-13h16zM67 53H51a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h16z" fill="#fff" fillRule="evenodd" />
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

export function LeadRow({ lead, selected, onToggle, sub }: { lead: Lead; selected?: boolean; onToggle?: (id: string) => void; sub?: string }) {
  const time = new Date(lead.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const picking = Boolean(onToggle)
  const wrap = (children: ReactNode) => picking
    ? <button type="button" className="grow lead-pick" aria-pressed={selected} onClick={() => onToggle!(lead.id)}>{children}</button>
    : <Link to={`/app/leads/${lead.id}`} className="grow" style={{ textDecoration: 'none' }}>{children}</Link>
  return (
    <div className={`lead ${lead.priority ? 'hot' : ''} ${lead.called ? 'called' : ''} ${selected ? 'picked' : ''}`}>
      {picking && (
        <input type="checkbox" className="lead-check" checked={!!selected} onChange={() => onToggle!(lead.id)} aria-label={`Select ${lead.name || 'this card'}`} />
      )}
      <Avatar lead={lead} />
      {wrap(<>
        <b>{lead.name || 'Unnamed lead'}</b>
        <div className="sub">{[lead.role, lead.company].filter(Boolean).join(', ')}</div>
        <div className="time">{sub ?? (lead.called ? `Called, met ${time}` : `Met ${time}`)}</div>
        {(lead.emailedAt || lead.whatsappedAt || lead.meetAt) ? (
          <div className="sent-tags">
            {lead.emailedAt ? <span className="sent-tag">✓ Email</span> : null}
            {lead.whatsappedAt ? <span className="sent-tag wa">✓ WhatsApp</span> : null}
            {lead.meetAt ? <span className="sent-tag">Meet {new Date(lead.meetAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span> : null}
          </div>
        ) : null}
      </>)}
      {lead.phone && !picking && (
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
