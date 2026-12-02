import { useState, type ChangeEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, CreditCard, Video, X } from 'lucide-react'
import { uid, useStore } from '../../services/store'
import { extractCard, readError } from '../../services/ai'
import CameraSheet, { type Shot as Photo } from '../../components/CameraSheet'
import type { Lead, LeadFields } from '../../services/types'
import { useToast } from '../../components/ui'
import SlotPicker, { defaultSlot } from '../../components/SlotPicker'
import { bookMeet, meetWhen } from '../../services/calendar'
import { findDuplicate, matchedText } from '../../services/duplicates'
import { buildFollowUp } from '../../services/followup'
import LeadEditForm from '../../components/LeadEditForm'
import { Avatar } from '../../components/ui'

type Step = 'selfie' | 'front' | 'back' | 'reading' | 'review'
const ORDER: Step[] = ['selfie', 'front', 'back', 'review']

const EMPTY: LeadFields = { name: '', company: '', role: '', phone: '', email: '', website: '' }

function Shot({ kind, value, onPick, label, hint, autoOpen, extra }: {
  kind: 'selfie' | 'card'; value?: string; onPick: (p: Photo) => void; label: string; hint: string
  autoOpen?: boolean; extra?: { label: string; onClick: () => void }
}) {
  const [open, setOpen] = useState(Boolean(autoOpen && !value))
  return (
    <>
    <button type="button" className={`shot ${kind} ${value ? 'filled' : ''}`} onClick={() => setOpen(true)}>
      {value ? (
        <>
          <img src={value} alt="" />
          <span className="retake">Retake</span>
        </>
      ) : (
        <>
          {kind === 'card' && <span className="card-frame" />}
          <span className="shot-ic">{kind === 'selfie' ? <Camera size={30} /> : <CreditCard size={30} />}</span>
          <b>{label}</b>
          <span>{hint}</span>
        </>
      )}
    </button>
    {open && <CameraSheet mode={kind} title={label} onClose={() => setOpen(false)} onShot={(p) => { setOpen(false); onPick(p) }}
      extra={extra && { label: extra.label, onClick: () => { setOpen(false); extra.onClick() } }} />}
    </>
  )
}

export default function Capture() {
  const nav = useNavigate()
  const toast = useToast()
  const { activeEvent, addLead, canAddLead, openFollowUp, profile, user, leads, events, removeLead } = useStore()
  const [dupEdit, setDupEdit] = useState(false)
  const [step, setStep] = useState<Step>('selfie')
  const [front, setFront] = useState<Photo>()
  const [back, setBack] = useState<Photo>()
  const [selfiePhoto, setSelfiePhoto] = useState<Photo>()
  const [fields, setFields] = useState<LeadFields>(EMPTY)
  const [fromAi, setFromAi] = useState(false)
  const [notes, setNotes] = useState('')
  const [priority, setPriority] = useState(false)
  const [meetSlot, setMeetSlot] = useState(defaultSlot)
  const [saving, setSaving] = useState(false)

  const [readMsg, setReadMsg] = useState('')
  if (!canAddLead) return <Navigate to="/app/upgrade" replace />
  const idx = ORDER.indexOf(step === 'reading' ? 'review' : step)

  // null = the back is blank; undefined = use whatever back photo we have
  const read = async (b: Photo | null | undefined = back) => {
    setStep('reading')
    setReadMsg('')
    try {
      const out = await extractCard(front?.hi, b ? b.hi : undefined)
      if (!out.found) {
        setReadMsg('No business card found in the photo. Retake it with the card filling the frame, or type the details.')
      } else {
        setFields((f) => ({ ...f, ...out.fields }))
        setFromAi(true)
      }
    } catch (err) {
      console.error('Card reading failed', err)
      setReadMsg(readError(err))
    }
    setStep('review')
  }

  const back1 = () => {
    if (step === 'selfie') nav(-1)
    else if (step === 'front') setStep('selfie')
    else if (step === 'back') setStep('front')
    else setStep('back')
  }

  const dup = findDuplicate(leads, fields)
  const save = async () => {
    if (!activeEvent) { toast('Set up your event first'); nav('/app/settings'); return }
    if (saving) return
    if (dup) { document.getElementById('dup-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return }
    const id = uid()
    let meet: { meetAt?: number; meetLink?: string; meetId?: string; emailedAt?: number; followedUpAt?: number } = {}
    if (priority && meetSlot) {
      setSaving(true)
      try {
        const me = profile?.name || user?.name || 'Me'
        const start = new Date(meetSlot)
        const msg = buildFollowUp(
          { name: me, business: profile?.business ?? '', pitch: profile?.pitch ?? '', country: profile?.country ?? '91' },
          { ...fields, notes, priority, called: false, id, eventId: activeEvent.id, createdAt: Date.now() } as Lead,
          activeEvent, { invite: { at: start.getTime() } })
        const m = await bookMeet({
          title: `${me}${profile?.business ? ` (${profile.business})` : ''} & ${fields.name || 'you'}: follow-up from ${activeEvent.name}`,
          start, minutes: 30, attendee: fields.email, details: msg.body,
        })
        meet = { meetAt: m.at, meetLink: m.link, meetId: m.id }
        // Google emails the invite (with the message and Meet link) to the lead, so the email is sent.
        if (/@/.test(fields.email)) Object.assign(meet, { emailedAt: Date.now(), followedUpAt: Date.now() })
      } catch (e) {
        toast(`Saved without a Meet: ${e instanceof Error ? e.message : 'Google Calendar didn’t answer'}`)
      }
      setSaving(false)
    }
    addLead({
      id, eventId: activeEvent.id, ...fields, notes, priority, called: false, ...meet,
      selfie: selfiePhoto?.lo, cardFront: front?.lo, cardBack: back?.lo, createdAt: Date.now(),
    })
    toast(meet.meetLink ? (meet.emailedAt ? `Saved. Meet booked for ${meetWhen(meet.meetAt!)} and ${fields.name.split(' ')[0] || 'they'} got your email with the link` : `Saved. Google Meet booked for ${meetWhen(meet.meetAt!)}`) : priority ? `${fields.name || 'Lead'} saved to Call first` : `${fields.name || 'Lead'} saved`)
    nav(priority ? '/app/priority' : '/app/leads')
    // Call first: straight to the WhatsApp / email send screen. No forms.
    if (priority && (fields.phone || fields.email)) setTimeout(() => openFollowUp(id), 300)
  }

  const set = (k: keyof LeadFields) => (e: ChangeEvent<HTMLInputElement>) => setFields((f) => ({ ...f, [k]: e.target.value }))

  return (
    <>
      <header className="app-top">
        <button className="icon-btn" onClick={back1} aria-label="Back"><ArrowLeft size={22} /></button>
        <span style={{ fontWeight: 600 }}>New lead</span>
        <button className="icon-btn" onClick={() => nav('/app')} aria-label="Cancel"><X size={22} /></button>
      </header>
      <main className="app-main" style={{ paddingBottom: 40 }}>
        <div className="cap-steps" aria-hidden="true">
          {ORDER.map((s, i) => <i key={s} className={i <= idx ? 'done' : ''} />)}
        </div>

        {step === 'selfie' && (
          <>
            <h1 className="cap-title">Take a selfie together</h1>
            <p className="cap-hint">It helps you put a face to the name later.</p>
            <Shot kind="selfie" value={selfiePhoto?.lo} onPick={setSelfiePhoto} label="Open front camera" hint="Both of you in the frame" />
            <div className="cap-actions">
              <button className="btn btn-primary btn-lg" disabled={!selfiePhoto} onClick={() => setStep('front')}>Next: card front</button>
              <button className="btn btn-ghost" onClick={() => setStep('front')}>Skip selfie</button>
            </div>
          </>
        )}

        {step === 'front' && (
          <>
            <h1 className="cap-title">Snap the front of the card</h1>
            <p className="cap-hint">Lay it flat with good light. Fit the card inside the frame.</p>
            <Shot kind="card" value={front?.lo} onPick={(p) => { setFront(p); setBack(undefined); setStep('back') }} label="Photograph card front" hint="Name and company side" autoOpen />
            <div className="cap-actions">
              <button className="btn btn-primary btn-lg" disabled={!front} onClick={() => setStep('back')}>Next: card back</button>
              <button className="btn btn-ghost" onClick={() => setStep('review')}>No card, type details</button>
            </div>
          </>
        )}

        {step === 'back' && (
          <>
            <h1 className="cap-title">Now the back</h1>
            <p className="cap-hint">Many cards have a phone number or address on the back.</p>
            <Shot kind="card" value={back?.lo} onPick={(p) => { setBack(p); read(p) }} label="Photograph card back" hint="Skip if the back is blank" autoOpen
              extra={{ label: 'Back is blank', onClick: () => read(null) }} />
            <div className="cap-actions">
              <button className="btn btn-primary btn-lg" onClick={() => read()}>{back ? 'Read card' : 'Back is blank, read card'}</button>
            </div>
          </>
        )}

        {step === 'reading' && (
          <div className="reading" role="status">
            <div className="reading-card">{front && <img src={front.lo} alt="" />}<div className="scan" /></div>
            <h1 className="cap-title" style={{ fontSize: 24 }}>Reading the card…</h1>
            <p className="cap-hint">Finding the name, company, role and phone number.</p>
          </div>
        )}

        {step === 'review' && (
          <>
            <h1 className="cap-title">Check the details</h1>
            {readMsg ? (
              <div className="read-msg" role="alert">
                <span>{readMsg}</span>
                {front && <button type="button" className="btn btn-ghost" onClick={() => { setFront(undefined); setBack(undefined); setStep('front') }}>Retake card</button>}
              </div>
            ) : (
              <p className="cap-hint">{fromAi ? 'Filled in from the card. Fix anything that looks off.' : 'Type in what you know. You can edit it later.'}</p>
            )}
            {(selfiePhoto || front || back) && (
              <div className="cap-thumbs">
                {[selfiePhoto, front, back].map((s, i) => s ? <img key={i} src={s.lo} alt="" /> : null)}
              </div>
            )}
            <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
              <div className="field"><label htmlFor="f-name">Name</label><input id="f-name" maxLength={120} value={fields.name} onChange={set('name')} autoComplete="off" required /></div>
              <div className="two">
                <div className="field"><label htmlFor="f-co">Company</label><input id="f-co" maxLength={160} value={fields.company} onChange={set('company')} /></div>
                <div className="field"><label htmlFor="f-role">Role</label><input id="f-role" maxLength={120} value={fields.role} onChange={set('role')} /></div>
              </div>
              <div className="two">
                <div className="field"><label htmlFor="f-phone">Phone</label><input id="f-phone" maxLength={40} type="tel" inputMode="tel" value={fields.phone} onChange={set('phone')} /></div>
                <div className="field"><label htmlFor="f-email">Email</label><input id="f-email" maxLength={160} type="email" inputMode="email" value={fields.email} onChange={set('email')} /></div>
              </div>
              <div className="field"><label htmlFor="f-notes">Notes</label><textarea id="f-notes" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you talk about? Any follow-up?" /></div>
              <label className="prio-toggle">
                <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
                <span><b>Call first</b><span>Highlights this lead in yellow, books a Google Meet and gets a WhatsApp follow-up ready.</span></span>
              </label>
              {priority && (
                <div className="fu-slot capture-meet">
                  <div className="fu-slot-head"><Video size={18} /><b>Google Meet with {fields.name.split(' ')[0] || 'them'}</b></div>
                  <SlotPicker value={meetSlot} onChange={setMeetSlot} />
                  <p className="fu-note">{meetSlot
                    ? fields.email ? `Goes into your Google Calendar. ${fields.email} gets the invite.` : 'Goes into your Google Calendar. The link goes in your WhatsApp message.'
                    : 'No meeting. The message will ask them for a time.'}</p>
                </div>
              )}
              {dup && (
                <div className="dup" id="dup-panel" role="alert">
                  <b>{dup.samePerson ? 'This card is already saved' : 'This card’s details are already saved'}</b>
                  <p>{dup.samePerson
                    ? `${dup.lead.name || 'This person'} is already in LeadCard. You can’t add the same card twice.`
                    : `The person looks different, but this ${matchedText(dup.on)} ${dup.on.length === 2 ? 'are' : 'is'} already on ${dup.lead.name || 'another'}’s card. You can’t add it again.`}</p>
                  <div className="dup-card">
                    <Avatar lead={dup.lead} />
                    <div style={{ minWidth: 0 }}>
                      <b>{dup.lead.name || 'Unnamed lead'}</b>
                      <div className="sub">{[dup.lead.role, dup.lead.company].filter(Boolean).join(', ')}</div>
                      <div className="sub">{[dup.on.includes('phone') && dup.lead.phone, dup.on.includes('email') && dup.lead.email].filter(Boolean).join(' · ')}</div>
                      <div className="sub">Saved at {events.find((e) => e.id === dup.lead.eventId)?.name || 'another event'}, {new Date(dup.lead.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</div>
                    </div>
                  </div>
                  {dupEdit ? (
                    <LeadEditForm lead={dup.lead} idPrefix="dup" onDone={(saved) => { setDupEdit(false); if (saved) toast('Saved card updated') }} />
                  ) : (
                    <div className="dup-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => setDupEdit(true)}>Review and edit saved card</button>
                      <button type="button" className="btn btn-ghost dup-del" onClick={() => {
                        if (window.confirm(`Delete ${dup.lead.name || 'the saved card'}? Its photos, notes and follow-up record go too. This can’t be undone.`)) {
                          removeLead(dup.lead.id); toast('Saved card deleted. You can save this one now.')
                        }
                      }}>Delete saved card</button>
                    </div>
                  )}
                </div>
              )}
              <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 6 }} disabled={saving || !!dup}>{saving ? 'Booking the Meet…' : priority && meetSlot ? 'Save and book Meet' : 'Save lead'}</button>
            </form>
          </>
        )}
      </main>
    </>
  )
}
