import { useState, type ChangeEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Camera, CreditCard, X } from 'lucide-react'
import { compressImage, uid, useStore } from '../../services/store'
import { extractCard } from '../../services/ai'
import type { LeadFields } from '../../services/types'
import { useToast } from '../../components/ui'

type Step = 'selfie' | 'front' | 'back' | 'reading' | 'review'
const ORDER: Step[] = ['selfie', 'front', 'back', 'review']

const EMPTY: LeadFields = { name: '', company: '', role: '', phone: '', email: '', website: '' }

function Shot({ kind, value, onPick, label, hint }: {
  kind: 'selfie' | 'card'; value?: string; onPick: (f: File) => void; label: string; hint: string
}) {
  const change = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) onPick(f)
    e.target.value = ''
  }
  return (
    <label className={`shot ${kind} ${value ? 'filled' : ''}`}>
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
      <input type="file" accept="image/*" capture={kind === 'selfie' ? 'user' : 'environment'} onChange={change} aria-label={label} />
    </label>
  )
}

export default function Capture() {
  const nav = useNavigate()
  const toast = useToast()
  const { activeEvent, addLead, canAddLead } = useStore()
  const [step, setStep] = useState<Step>('selfie')
  const [selfie, setSelfie] = useState<string>()
  const [front, setFront] = useState<string>()
  const [back, setBack] = useState<string>()
  const [fields, setFields] = useState<LeadFields>(EMPTY)
  const [fromAi, setFromAi] = useState(false)
  const [notes, setNotes] = useState('')
  const [priority, setPriority] = useState(false)

  const pick = (set: (v: string) => void) => async (f: File) => set(await compressImage(f))
  if (!canAddLead) return <Navigate to="/app/upgrade" replace />
  const idx = ORDER.indexOf(step === 'reading' ? 'review' : step)

  const read = async () => {
    setStep('reading')
    try {
      const out = await extractCard(front, back)
      setFields(out)
      setFromAi(true)
    } catch {
      toast('Couldn’t read the card. Type the details in instead.')
    }
    setStep('review')
  }

  const back1 = () => {
    if (step === 'selfie') nav(-1)
    else if (step === 'front') setStep('selfie')
    else if (step === 'back') setStep('front')
    else setStep('back')
  }

  const save = () => {
    if (!activeEvent) { toast('Set up your event first'); nav('/app/settings'); return }
    addLead({
      id: uid(), eventId: activeEvent.id, ...fields, notes, priority, called: false,
      selfie, cardFront: front, cardBack: back, createdAt: Date.now(),
    })
    toast(priority ? `${fields.name || 'Lead'} saved to Call first` : `${fields.name || 'Lead'} saved`)
    nav(priority ? '/app/priority' : '/app/leads')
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
            <Shot kind="selfie" value={selfie} onPick={pick(setSelfie)} label="Open front camera" hint="Both of you in the frame" />
            <div className="cap-actions">
              <button className="btn btn-primary btn-lg" disabled={!selfie} onClick={() => setStep('front')}>Next: card front</button>
              <button className="btn btn-ghost" onClick={() => setStep('front')}>Skip selfie</button>
            </div>
          </>
        )}

        {step === 'front' && (
          <>
            <h1 className="cap-title">Snap the front of the card</h1>
            <p className="cap-hint">Lay it flat with good light. Fit the card inside the frame.</p>
            <Shot kind="card" value={front} onPick={pick(setFront)} label="Photograph card front" hint="Name and company side" />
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
            <Shot kind="card" value={back} onPick={pick(setBack)} label="Photograph card back" hint="Skip if the back is blank" />
            <div className="cap-actions">
              <button className="btn btn-primary btn-lg" onClick={read}>{back ? 'Read card' : 'Back is blank, read card'}</button>
            </div>
          </>
        )}

        {step === 'reading' && (
          <div className="reading" role="status">
            <div className="reading-card">{front && <img src={front} alt="" />}<div className="scan" /></div>
            <h1 className="cap-title" style={{ fontSize: 24 }}>Reading the card…</h1>
            <p className="cap-hint">Finding the name, company, role and phone number.</p>
          </div>
        )}

        {step === 'review' && (
          <>
            <h1 className="cap-title">Check the details</h1>
            <p className="cap-hint">{fromAi ? 'Filled in from the card. Fix anything that looks off.' : 'Type in what you know. You can edit it later.'}</p>
            {(selfie || front || back) && (
              <div className="cap-thumbs">
                {[selfie, front, back].map((s, i) => s ? <img key={i} src={s} alt="" /> : null)}
              </div>
            )}
            <form className="form" onSubmit={(e) => { e.preventDefault(); save() }}>
              <div className="field"><label htmlFor="f-name">Name</label><input id="f-name" value={fields.name} onChange={set('name')} autoComplete="off" required /></div>
              <div className="two">
                <div className="field"><label htmlFor="f-co">Company</label><input id="f-co" value={fields.company} onChange={set('company')} /></div>
                <div className="field"><label htmlFor="f-role">Role</label><input id="f-role" value={fields.role} onChange={set('role')} /></div>
              </div>
              <div className="two">
                <div className="field"><label htmlFor="f-phone">Phone</label><input id="f-phone" type="tel" inputMode="tel" value={fields.phone} onChange={set('phone')} /></div>
                <div className="field"><label htmlFor="f-email">Email</label><input id="f-email" type="email" inputMode="email" value={fields.email} onChange={set('email')} /></div>
              </div>
              <div className="field"><label htmlFor="f-notes">Notes</label><textarea id="f-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you talk about? Any follow-up?" /></div>
              <label className="prio-toggle">
                <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
                <span><b>Call first</b><span>Highlights this lead in yellow and adds it to your Call first list.</span></span>
              </label>
              <button type="submit" className="btn btn-primary btn-lg" style={{ marginTop: 6 }}>Save lead</button>
            </form>
          </>
        )}
      </main>
    </>
  )
}
