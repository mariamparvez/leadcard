import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExternalLink, FileSpreadsheet, Loader2, LogOut } from 'lucide-react'
import { eventStatus, fmtTime, uid, useStore } from '../../services/store'
import { sendEventToSheet, SHEET_COLUMNS } from '../../services/sheets'
import { useToast } from '../../components/ui'
import { Link } from 'react-router-dom'
import { FREE_LEAD_LIMIT, PRO_PRICE } from '../../config'
import { introReady } from '../../services/followup'
import type { LeadEvent } from '../../services/types'

const blank = (): LeadEvent => ({ id: uid(), name: '', venue: '', date: new Date().toISOString().slice(0, 10), start: '11:00', end: '17:00' })

export default function Settings() {
  const { events, activeEvent, setActiveEvent, saveEvent, eventLeads, user, signOut, demo, plan, leads, profile, saveProfile } = useStore()
  const [intro, setIntro] = useState(() => profile ?? { name: user?.name ?? '', business: '', pitch: '', country: '91' })
  const [editIntro, setEditIntro] = useState(false)
  const askIntro = !introReady(profile) || editIntro
  const toast = useToast()
  const nav = useNavigate()
  const [sending, setSending] = useState(false)
  const [editing, setEditing] = useState<LeadEvent | null>(() => (events.length ? null : blank()))

  const send = async () => {
    if (!activeEvent) return
    setSending(true)
    try {
      const url = await sendEventToSheet(activeEvent, eventLeads)
      saveEvent({ ...activeEvent, sheetUrl: url, sentToSheetAt: Date.now() })
      toast(`Sent ${eventLeads.length} cards to Google Sheets`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t reach Google Sheets. Try again.')
    }
    setSending(false)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!editing) return
    if (editing.end <= editing.start) { toast('End time must be after the start time'); return }
    saveEvent(editing)
    if (askIntro) {
      saveProfile({
        name: intro.name.trim().slice(0, 80) || user?.name || 'Me',
        business: intro.business.trim().slice(0, 120),
        pitch: intro.pitch.trim().slice(0, 400),
        country: intro.country.replace(/\D/g, '').slice(0, 4) || '91',
      })
      setEditIntro(false)
    }
    setEditing(null)
    toast('Event saved')
  }
  const hot = eventLeads.filter((l) => l.priority).length

  return (
    <>
      <main className="app-main">
        <div className="page-head"><div><h2 className="page-title">Event & Sheets</h2><p className="page-sub">Set your event hours and send your cards to Google Sheets.</p></div></div>

        {activeEvent && (
          <section className="panel">
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span className="sheets-ic"><FileSpreadsheet size={22} /></span>
              <div>
                <h2>Google Sheet for {activeEvent.name}</h2>
                <p style={{ color: 'var(--muted)', fontSize: 15 }}>
                  {activeEvent.sentToSheetAt
                    ? `Last sent ${new Date(activeEvent.sentToSheetAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. Send again to add new cards.`
                    : eventStatus(activeEvent) === 'ended'
                      ? 'The event has ended. Your Sheet is ready to send.'
                      : `Sent to your Drive automatically at ${fmtTime(activeEvent.end)}. You can also send it now.`}
                </p>
              </div>
            </div>
            <p style={{ fontSize: 14, color: 'var(--muted)', marginTop: 14 }}>
              The Sheet has two tabs: <b style={{ color: 'var(--ink)' }}>Call first</b> ({hot}) and <b style={{ color: 'var(--ink)' }}>All cards</b> ({eventLeads.length}),
              with call-first rows in yellow at the top. Columns: {SHEET_COLUMNS.join(', ')}.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
              <button className="btn btn-primary" onClick={send} disabled={sending || eventLeads.length === 0}>
                {sending ? <><Loader2 size={18} className="spin" /> Sending…</> : <><FileSpreadsheet size={18} /> Send to Google Sheets</>}
              </button>
              {activeEvent.sheetUrl && (
                <a className="btn btn-ghost" href={activeEvent.sheetUrl} target="_blank" rel="noreferrer"><ExternalLink size={18} /> Open Sheet</a>
              )}
            </div>
          </section>
        )}

        <section className="panel">
          <h2>{events.length ? 'Events' : 'Set up your event'}</h2>
          {events.length > 1 && <p>Leads are saved to whichever event is selected.</p>}
          {events.length > 0 && <div className="event-pick">
            {events.map((ev) => (
              <button key={ev.id} className={ev.id === activeEvent?.id ? 'on' : ''} onClick={() => setActiveEvent(ev.id)} aria-pressed={ev.id === activeEvent?.id}>
                <b>{ev.name}</b>
                <span>{new Date(`${ev.date}T00:00`).toLocaleDateString([], { dateStyle: 'medium' })}, {fmtTime(ev.start)} to {fmtTime(ev.end)}</span>
              </button>
            ))}
          </div>}
          {!editing && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 14 }}>
              {activeEvent && <button className="btn btn-ghost" onClick={() => setEditing(activeEvent)}>Edit event</button>}
              <button className="btn btn-ghost" onClick={() => setEditing(blank())}>Add another event</button>
            </div>
          )}
          {!editing && activeEvent && (
            <p className="intro-line" style={{ marginTop: 14 }}>
              {introReady(profile)
                ? <>Follow-ups go out as <b>{profile!.name}{profile!.business ? `, ${profile!.business}` : ''}</b>. </>
                : <>Add your business so follow-ups introduce you properly. </>}
              <button type="button" className="link-btn" onClick={() => { setIntro(profile ?? intro); setEditIntro(true); setEditing(activeEvent) }}>{introReady(profile) ? 'Change' : 'Add details'}</button>
            </p>
          )}

          {editing && (
            <form className="form" onSubmit={submit} style={events.length ? { borderTop: '1px solid var(--line)', paddingTop: 18 } : undefined}>
              <div className="field"><label htmlFor="e-name">Event name</label><input id="e-name" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Chennai Founders Meetup" /></div>
              <div className="field"><label htmlFor="e-venue">Venue</label><input id="e-venue" value={editing.venue} onChange={(e) => setEditing({ ...editing, venue: e.target.value })} /></div>
              <div className="field"><label htmlFor="e-date">Date</label><input id="e-date" type="date" required value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} /></div>
              <div className="two">
                <div className="field"><label htmlFor="e-start">Starts</label><input id="e-start" type="time" required value={editing.start} onChange={(e) => setEditing({ ...editing, start: e.target.value })} /></div>
                <div className="field"><label htmlFor="e-end">Ends</label><input id="e-end" type="time" required value={editing.end} onChange={(e) => setEditing({ ...editing, end: e.target.value })} /></div>
              </div>
              {askIntro ? (
                <fieldset className="intro-set">
                  <legend>Your follow-up details</legend>
                  <p>Asked once. Used in the WhatsApp, email and Google Meet invite for everyone you mark Call first.</p>
                  <div className="two">
                    <div className="field"><label htmlFor="i-name">Your name</label><input id="i-name" required maxLength={80} value={intro.name} onChange={(e) => setIntro({ ...intro, name: e.target.value })} autoComplete="name" /></div>
                    <div className="field"><label htmlFor="i-biz">Your business</label><input id="i-biz" maxLength={120} value={intro.business} onChange={(e) => setIntro({ ...intro, business: e.target.value })} placeholder="e.g. Desniosense" /></div>
                  </div>
                  <div className="field"><label htmlFor="i-pitch">What you do, in a line</label><input id="i-pitch" maxLength={400} value={intro.pitch} onChange={(e) => setIntro({ ...intro, pitch: e.target.value })} placeholder="e.g. We design custom caps and merch for startups and events." /></div>
                  <div className="field"><label htmlFor="i-cc">Country code for numbers without one</label><input id="i-cc" inputMode="numeric" maxLength={4} value={intro.country} onChange={(e) => setIntro({ ...intro, country: e.target.value })} style={{ maxWidth: 120 }} /></div>
                </fieldset>
              ) : (
                <p className="intro-line">Follow-ups go out as <b>{profile!.name}{profile!.business ? `, ${profile!.business}` : ''}</b>. <button type="button" className="link-btn" onClick={() => { setIntro(profile!); setEditIntro(true) }}>Change</button></p>
              )}
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-primary" type="submit">Save event</button>
                {events.length > 0 && <button className="btn btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button>}
              </div>
            </form>
          )}
        </section>

        {demo && (
          <section className="panel">
            <h2>Demo mode</h2>
            <p>Firebase isn’t connected on this copy, so leads are kept in this browser and sign-in, card reading and Sheets are simulated.</p>
          </section>
        )}

        <section className="panel">
          <h2>Plan</h2>
          {plan.pro ? (
            <p>LeadCard Pro{plan.until ? `, unlimited leads until ${new Date(plan.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ', unlimited leads'}.</p>
          ) : (
            <>
              <p>Free plan: {Math.min(leads.length, FREE_LEAD_LIMIT)} of {FREE_LEAD_LIMIT} leads used. Pro is {PRO_PRICE} a year for unlimited leads.</p>
              <Link to="/app/upgrade" className="btn btn-ghost" style={{ marginTop: 14 }}>Upgrade to Pro</Link>
            </>
          )}
        </section>

        <section className="panel">
          <h2>Account</h2>
          <p>Signed in with Google as {user?.email}</p>
          <button className="btn btn-ghost" style={{ marginTop: 14 }} onClick={async () => { await signOut(); nav('/') }}><LogOut size={18} /> Sign out</button>
        </section>
      </main>
    </>
  )
}
