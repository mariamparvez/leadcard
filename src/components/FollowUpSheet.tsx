import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Image as ImageIcon, Mail, MessageCircle, Video, X } from 'lucide-react'
import { useStore } from '../services/store'
import { buildFollowUp, gmailLink, introReady, whatsappLink } from '../services/followup'
import SlotPicker, { defaultSlot } from './SlotPicker'
import type { Profile } from '../services/types'
import { bookMeet, meetWhen } from '../services/calendar'
import { Avatar, useToast } from './ui'
import './followup.css'

/** Opens after a lead is marked Call first: a ready-to-send WhatsApp and email from the user's own accounts. */
export default function FollowUpSheet() {
  const { followUpId, openFollowUp, leads, events, profile: saved, updateLead, user } = useStore()
  // Never stop to ask: fall back to the Google account name if the intro wasn't filled in.
  const profile: Profile = introReady(saved) ? saved! : { name: user?.name || 'Me', business: '', pitch: '', country: saved?.country || '91' }
  const toast = useToast()
  const lead = leads.find((l) => l.id === followUpId)
  const event = events.find((e) => e.id === lead?.eventId)
  const draft = useMemo(() => (lead ? buildFollowUp(profile, lead, event) : null), [lead, profile.name, profile.business, profile.pitch, event]) // eslint-disable-line react-hooks/exhaustive-deps
  const [body, setBody] = useState('')
  const [subject, setSubject] = useState('')
  const [slot, setSlot] = useState(defaultSlot)
  const [busy, setBusy] = useState<'' | 'meet' | 'mail'>('')
  const [showMeet, setShowMeet] = useState(false)
  const [showMsg, setShowMsg] = useState(false)
  useEffect(() => { setShowMeet(false); setShowMsg(false); setSlot(defaultSlot()) }, [followUpId])

  useEffect(() => { if (draft) { setBody(draft.body); setSubject(draft.subject) } }, [draft])
  useEffect(() => {
    if (!followUpId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') openFollowUp(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [followUpId, openFollowUp])

  // Phones can share a photo + text to WhatsApp through the share sheet (the user picks the chat).
  const selfieFile = useMemo(() => {
    if (!lead?.selfie?.startsWith('data:image/')) return null
    try {
      const [head, b64] = lead.selfie.split(',')
      const type = head.slice(5, head.indexOf(';'))
      const bin = atob(b64); const bytes = new Uint8Array(bin.length)
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
      return new File([bytes], 'us-at-the-event.jpg', { type })
    } catch { return null }
  }, [lead?.selfie])
  const canShareSelfie = !!selfieFile && typeof navigator.canShare === 'function' && navigator.canShare({ files: [selfieFile] })

  if (!followUpId || !lead) return null
  const close = () => openFollowUp(null)
  const sent = (via: 'email' | 'whatsapp') => {
    const now = Date.now()
    updateLead(lead.id, via === 'email' ? { followedUpAt: now, emailedAt: now } : { followedUpAt: now, whatsappedAt: now })
  }

  return (
    <div className="fu-backdrop" onClick={close}>
      <section className="fu-sheet" role="dialog" aria-modal="true" aria-labelledby="fu-title" onClick={(e) => e.stopPropagation()}>
        <header className="fu-head">
          <Avatar lead={lead} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 id="fu-title">Follow up with {lead.name.split(' ')[0] || 'this lead'}</h2>
            <p>{[lead.role, lead.company].filter(Boolean).join(', ') || 'Marked Call first'}</p>
          </div>
          <button className="icon-btn" onClick={close} aria-label="Close"><X size={22} /></button>
        </header>

        <div className="fu-body">
          {lead.phone ? (
            <a className="btn fu-wa fu-wa-big" href={whatsappLink(lead.phone, body, profile.country)} target="_blank" rel="noreferrer" onClick={() => sent('whatsapp')}>
              <MessageCircle size={21} /> WhatsApp {lead.name.split(' ')[0] || 'them'}
              <small>{lead.phone}</small>
            </a>
          ) : <p className="fu-missing">No phone number on this card, so no WhatsApp.</p>}
          {canShareSelfie && lead.phone && (
            <button type="button" className="btn btn-ghost fu-share" onClick={async () => {
              try { await navigator.share({ files: [selfieFile!], text: body }); sent('whatsapp') } catch { /* cancelled */ }
            }}>
              <ImageIcon size={19} /> WhatsApp with your selfie
            </button>
          )}
          {lead.email && (
            <a className="btn btn-primary fu-mail" href={gmailLink(lead.email, subject, body)} target="_blank" rel="noreferrer" onClick={() => sent('email')}>
              <Mail size={19} /> Email {lead.email}
            </a>
          )}

          <div className="fu-slot">
            <div className="fu-slot-head">
              <Video size={18} />
              <b>{lead.meetLink && lead.meetAt ? `Google Meet on ${meetWhen(lead.meetAt)}` : 'No Google Meet yet'}</b>
              <button type="button" className="link-btn" style={{ marginLeft: 'auto' }} onClick={() => setShowMeet(!showMeet)}>{lead.meetLink ? 'Change' : 'Add one'}</button>
            </div>
            {lead.meetLink && <a className="fu-meetlink" href={lead.meetLink} target="_blank" rel="noreferrer">{lead.meetLink.replace('https://', '')}</a>}
            {showMeet && (
              <div style={{ marginTop: 10 }}>
                <SlotPicker value={slot} onChange={setSlot} />
                <button type="button" className="btn btn-dark" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }} disabled={!slot || busy !== ''} onClick={async () => {
                  setBusy('meet')
                  try {
                    const start = new Date(slot)
                    const inv = buildFollowUp(profile, lead, event, { invite: { at: start.getTime() } })
                    const m = await bookMeet({
                      title: `${profile.name}${profile.business ? ` (${profile.business})` : ''} & ${lead.name || 'you'}: follow-up${event?.name ? ` from ${event.name}` : ''}`,
                      start, minutes: 30, attendee: lead.email, replaceId: lead.meetId, details: inv.body,
                    })
                    const now = Date.now()
                    updateLead(lead.id, { meetAt: m.at, meetLink: m.link, meetId: m.id, ...(/@/.test(lead.email) ? { emailedAt: now, followedUpAt: now } : {}) })
                    setShowMeet(false)
                    toast(lead.email ? `Meet booked. ${lead.name.split(' ')[0] || 'They'} got your email with the Meet link.` : 'Meet booked in your calendar')
                  } catch (e) { toast(e instanceof Error ? e.message : 'Could not book the Meet') }
                  setBusy('')
                }}>{busy === 'meet' ? 'Booking…' : lead.meetLink ? 'Move the Meet' : 'Book the Meet'}</button>
              </div>
            )}
          </div>

          <button type="button" className="fu-toggle" aria-expanded={showMsg} onClick={() => setShowMsg(!showMsg)}>
            <ChevronDown size={18} style={{ transform: showMsg ? 'rotate(180deg)' : undefined }} /> {showMsg ? 'Hide the message' : 'See or edit the message'}
          </button>
          {showMsg ? (
            <>
              <div className="field">
                <label htmlFor="fu-msg">Message</label>
                <textarea id="fu-msg" rows={9} value={body} onChange={(e) => setBody(e.target.value)} />
              </div>
              {lead.email && (
                <>
                  <div className="field">
                    <label htmlFor="fu-sub">Email subject</label>
                    <input id="fu-sub" value={subject} onChange={(e) => setSubject(e.target.value)} />
                  </div>
                </>
              )}
            </>
          ) : <p className="fu-preview">{body.split('\n').filter(Boolean).slice(0, 2).join(' ')}</p>}
        </div>
      </section>
    </div>
  )
}

