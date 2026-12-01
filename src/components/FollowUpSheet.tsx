import { useEffect, useMemo, useState } from 'react'
import { Check, Image as ImageIcon, Mail, MessageCircle, Video, X } from 'lucide-react'
import { useStore } from '../services/store'
import { buildFollowUp, gmailLink, introReady, whatsappLink } from '../services/followup'
import { bookMeet, meetWhen } from '../services/calendar'
import { sendGmail } from '../services/gmail'
import IntroForm from './IntroForm'
import { Avatar, useToast } from './ui'
import './followup.css'

/** Opens after a lead is marked Call first: a ready-to-send WhatsApp and email from the user's own accounts. */
export default function FollowUpSheet() {
  const { followUpId, openFollowUp, leads, events, profile, updateLead } = useStore()
  const toast = useToast()
  const lead = leads.find((l) => l.id === followUpId)
  const event = events.find((e) => e.id === lead?.eventId)
  const draft = useMemo(() => (lead && profile && introReady(profile) ? buildFollowUp(profile, lead, event) : null), [lead, profile, event])
  const [body, setBody] = useState('')
  const [subject, setSubject] = useState('')
  const [slot, setSlot] = useState(defaultSlot)
  const [busy, setBusy] = useState<'' | 'meet' | 'mail'>('')
  const [mailed, setMailed] = useState(false)
  useEffect(() => { setMailed(false); setSlot(defaultSlot()) }, [followUpId])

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
  const sent = () => updateLead(lead.id, { followedUpAt: Date.now() })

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

        {!introReady(profile) ? (
          <div className="fu-body">
            <p className="fu-note">Set up your intro once. It's used in every follow-up message.</p>
            <IntroForm submitLabel="Save and write the message" />
          </div>
        ) : (
          <div className="fu-body">
            <div className="fu-slot">
              <div className="fu-slot-head">
                <Video size={18} />
                <b>{lead.meetLink && lead.meetAt ? `Google Meet on ${meetWhen(lead.meetAt)}` : 'Pick a time for a Google Meet'}</b>
              </div>
              <div className="fu-chips" role="group" aria-label="Quick times">
                {quickSlots().map((q) => (
                  <button type="button" key={q.label} className={`fu-chip${slot === q.value ? ' on' : ''}`} onClick={() => setSlot(q.value)}>{q.label}</button>
                ))}
              </div>
              <div className="fu-slot-row">
                <input aria-label="Date and time" type="datetime-local" value={slot} min={toLocal(new Date())} onChange={(e) => setSlot(e.target.value)} />
                <button type="button" className="btn btn-dark" disabled={!slot || busy !== ''} onClick={async () => {
                  setBusy('meet')
                  try {
                    const m = await bookMeet({
                      title: `${profile!.name}${profile!.business ? ` (${profile!.business})` : ''} <> ${lead.name || 'Follow-up'}`,
                      start: new Date(slot), minutes: 30, attendee: lead.email, replaceId: lead.meetId,
                      details: `Follow-up from ${event?.name || 'our meeting'}. Booked with LeadCard.`,
                    })
                    updateLead(lead.id, { meetAt: m.at, meetLink: m.link, meetId: m.id })
                    toast(lead.email ? 'Meet booked. Google sent them the invite.' : 'Meet booked in your calendar')
                  } catch (e) { toast(e instanceof Error ? e.message : 'Could not book the Meet') }
                  setBusy('')
                }}>
                  {busy === 'meet' ? 'Booking…' : lead.meetLink ? 'Move Meet' : 'Book Meet'}
                </button>
              </div>
              {lead.meetLink && <a className="fu-meetlink" href={lead.meetLink} target="_blank" rel="noreferrer">{lead.meetLink.replace('https://', '')}</a>}
            </div>

            <div className="field">
              <label htmlFor="fu-msg">Message</label>
              <textarea id="fu-msg" rows={9} value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
            {lead.email && (
              <div className="field">
                <label htmlFor="fu-sub">Email subject</label>
                <input id="fu-sub" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
            )}
            <div className="fu-actions">
              {lead.email ? (
                <button type="button" className="btn btn-primary" disabled={busy !== '' || mailed} onClick={async () => {
                  setBusy('mail')
                  try { await sendGmail(lead.email, subject, body); setMailed(true); sent(); toast(`Email sent to ${lead.email}`) }
                  catch (e) { toast(e instanceof Error ? e.message : 'Could not send the email') }
                  setBusy('')
                }}>
                  {mailed ? <><Check size={19} /> Email sent</> : <><Mail size={19} /> {busy === 'mail' ? 'Sending…' : 'Send email now'}</>}
                </button>
              ) : <span className="fu-missing">No email on this card</span>}
              {lead.phone ? (
                <a className="btn fu-wa" href={whatsappLink(lead.phone, body, profile!.country)} target="_blank" rel="noreferrer" onClick={sent}>
                  <MessageCircle size={19} /> WhatsApp
                </a>
              ) : <span className="fu-missing">No phone number on this card</span>}
            </div>
            {canShareSelfie && (
              <button type="button" className="btn btn-ghost fu-share" onClick={async () => {
                try { await navigator.share({ files: [selfieFile!], text: body }); sent() } catch { /* cancelled */ }
              }}>
                <ImageIcon size={19} /> WhatsApp with your selfie
              </button>
            )}
            {lead.email && (
              <a className="fu-gmail" href={gmailLink(lead.email, subject, body)} target="_blank" rel="noreferrer">
                Edit in Gmail before sending
              </a>
            )}
            <p className="fu-fine">
              Everything goes from your own Gmail, Google Calendar and WhatsApp, so they see it's you. "WhatsApp with your selfie" opens your phone's share menu: pick WhatsApp, then their chat. Edit your intro any time in Event &amp; Sheets.
            </p>
          </div>
        )}
      </section>
    </div>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
function toLocal(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function at(daysAhead: number, hour: number) {
  const d = new Date(); d.setDate(d.getDate() + daysAhead); d.setHours(hour, 0, 0, 0)
  // Skip weekends for the quick picks.
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1)
  return d
}
function defaultSlot() { return toLocal(at(1, 11)) }
function quickSlots() {
  const label = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${d.toLocaleTimeString('en-US', { hour: 'numeric' }).toLowerCase().replace(' ', '')}`
  return [at(1, 11), at(1, 16), at(2, 11), at(2, 16)].map((d) => ({ label: label(d), value: toLocal(d) }))
}
