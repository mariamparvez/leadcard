import { useEffect, useMemo, useState } from 'react'
import { Check, Mail, MessageCircle, X } from 'lucide-react'
import { useStore } from '../services/store'
import { buildFollowUp, gmailLink, introReady, whatsappLink } from '../services/followup'
import type { Profile } from '../services/types'
import { Avatar } from './ui'
import './followup.css'

/**
 * Follow up with several cards in a row. Browsers only let one email or WhatsApp open per tap,
 * so this goes one person at a time: tap Email or WhatsApp, then Next.
 */
export default function BatchFollowUp({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { leads, events, profile: saved, user, updateLead } = useStore()
  const profile: Profile = introReady(saved) ? saved! : { name: user?.name || 'Me', business: '', pitch: '', country: saved?.country || '91' }
  // Freeze the list when the sheet opens, so ticking someone off doesn't reorder it.
  const [queue] = useState(() => ids.filter((id) => leads.some((l) => l.id === id)))
  const [i, setI] = useState(0)
  const [done, setDone] = useState<Record<string, ('email' | 'whatsapp')[]>>({})
  const lead = leads.find((l) => l.id === queue[i])
  const event = events.find((e) => e.id === lead?.eventId)
  const msg = useMemo(() => (lead ? buildFollowUp(profile, lead, event) : null), [lead, event, profile.name, profile.business, profile.pitch]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const sent = (via: 'email' | 'whatsapp') => {
    if (!lead) return
    const now = Date.now()
    updateLead(lead.id, via === 'email' ? { followedUpAt: now, emailedAt: now } : { followedUpAt: now, whatsappedAt: now })
    setDone((d) => ({ ...d, [lead.id]: [...new Set([...(d[lead.id] ?? []), via])] }))
  }

  const finished = i >= queue.length
  const reached = Object.keys(done).length
  const first = (n: string) => n.split(' ')[0] || 'them'

  return (
    <div className="fu-backdrop" onClick={onClose}>
      <section className="fu-sheet" role="dialog" aria-modal="true" aria-labelledby="bf-title" onClick={(e) => e.stopPropagation()}>
        <header className="fu-head">
          {lead && !finished ? <Avatar lead={lead} /> : null}
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 id="bf-title">{finished ? 'Follow-ups done' : `Follow up with ${first(lead?.name || '')}`}</h2>
            <p>{finished ? `You reached ${reached} of ${queue.length}.` : `${i + 1} of ${queue.length}${lead?.company ? `, ${lead.company}` : ''}`}</p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={22} /></button>
        </header>

        {!finished && <div className="bf-progress" aria-hidden="true"><i style={{ width: `${(i / queue.length) * 100}%` }} /></div>}

        {finished ? (
          <div className="fu-body">
            <p className="fu-note" style={{ fontSize: 15 }}>Each card is ticked with what you sent, and it shows in your Google Sheet next time you send it.</p>
            <button className="btn btn-primary btn-block" onClick={onClose}>Close</button>
          </div>
        ) : lead && msg ? (
          <div className="fu-body">
            {lead.phone ? (
              <a className="btn fu-wa fu-wa-big" href={whatsappLink(lead.phone, msg.body, profile.country)} target="_blank" rel="noreferrer" onClick={() => sent('whatsapp')}>
                {done[lead.id]?.includes('whatsapp') ? <Check size={21} /> : <MessageCircle size={21} />} WhatsApp {first(lead.name)}
                <small>{lead.phone}</small>
              </a>
            ) : <p className="fu-missing">No phone number on this card.</p>}
            {lead.email ? (
              <a className="btn btn-primary fu-mail" style={{ margin: 0 }} href={gmailLink(lead.email, msg.subject, msg.body)} target="_blank" rel="noreferrer" onClick={() => sent('email')}>
                {done[lead.id]?.includes('email') ? <Check size={19} /> : <Mail size={19} />} Email {lead.email}
              </a>
            ) : <p className="fu-missing">No email on this card.</p>}
            {(lead.emailedAt || lead.whatsappedAt) && !done[lead.id] ? (
              <p className="fu-note">Already sent: {[lead.emailedAt && 'email', lead.whatsappedAt && 'WhatsApp'].filter(Boolean).join(' and ')}.</p>
            ) : null}
            <p className="fu-preview">{msg.body.split('\n').filter(Boolean).slice(0, 2).join(' ')}</p>
            <div className="bf-nav">
              <button className="btn btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
              <button className="btn btn-dark" onClick={() => setI(i + 1)}>{done[lead.id] ? (i + 1 < queue.length ? 'Next' : 'Finish') : 'Skip'}</button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  )
}
