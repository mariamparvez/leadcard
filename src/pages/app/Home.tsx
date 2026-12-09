import { Link } from 'react-router-dom'
import { Clock, MapPin, ScanLine, FileSpreadsheet } from 'lucide-react'
import { eventStatus, fmtTime, useStore } from '../../services/store'
import './upgrade.css'
import { LeadRow } from '../../components/ui'

export default function Home() {
  const { activeEvent: ev, eventLeads, plan, leads, leadLimit } = useStore()

  if (!ev) {
    return (
      <main className="app-main" style={{ paddingTop: 24 }}>
        <div className="empty">
          <h3>Set up your first event</h3>
          <p>Add the event’s name and hours. At the end time, LeadCard gets your Google Sheet ready.</p>
          <Link to="/app/settings" className="btn btn-primary">Set up your event</Link>
        </div>
      </main>
    )
  }

  const status = eventStatus(ev)
  const start = new Date(`${ev.date}T${ev.start}`).getTime()
  const end = new Date(`${ev.date}T${ev.end}`).getTime()
  const pct = Math.max(0, Math.min(100, ((Date.now() - start) / (end - start)) * 100))
  const recent = [...eventLeads].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3)

  return (
    <>
      <main className="app-main">
        <div className="home-top">
        <section className="event-card">
          <div>
            <div className="event-meta">
              <span><MapPin size={15} />{ev.venue}</span>
              <span><Clock size={15} />{fmtTime(ev.start)} to {fmtTime(ev.end)}</span>
            </div>
          </div>
          <div>
            <div className="progress"><i style={{ width: `${status === 'ended' ? 100 : pct}%` }} /></div>
            <div className="progress-labels"><span>{fmtTime(ev.start)}</span><span>Sheet ready at {fmtTime(ev.end)}</span></div>
          </div>
        </section>

        <div className="home-side">
        <Link to="/app/scan" className="scan-cta">
          <span className="ic"><ScanLine size={24} /></span>
          <span><b>Scan a lead</b><span>Selfie, then the card</span></span>
        </Link>
        </div>
        </div>

        {!plan.pro && (
          <Link to="/app/upgrade" className={`usage ${leads.length >= leadLimit ? 'full' : ''}`}>
            <span><b>{Math.min(leads.length, leadLimit)} of {leadLimit}</b> free leads used</span>
            <span className="go">{leads.length >= leadLimit ? 'Upgrade to keep scanning' : 'See Pro'}</span>
          </Link>
        )}

        {status === 'ended' && (
          <div className="sheet-banner">
            <div className="row">
              <span className="sheets-ic"><FileSpreadsheet size={22} /></span>
              <div>
                <b>{ev.sentToSheetAt ? 'Your Google Sheet is ready' : 'Your event has ended'}</b>
                <p>{ev.sentToSheetAt ? `${eventLeads.length} cards are in your Drive.` : `Send all ${eventLeads.length} cards to a Google Sheet in your Drive.`}</p>
              </div>
            </div>
            <Link to="/app/settings" className="btn btn-ghost">{ev.sentToSheetAt ? 'Open Sheet settings' : 'Send to Google Sheets'}</Link>
          </div>
        )}

        <Link to="/app/dashboard" className="usage" style={{ marginTop: 10 }}>
          <span><b>Dashboard</b> every contact, who's followed up, and your Sheets report</span>
          <span className="go">Open</span>
        </Link>

        <div className="section-label">
          <span>Recently scanned</span>
          {eventLeads.length > 3 && <Link to="/app/leads">See all</Link>}
        </div>
        {recent.length ? (
          <div className="leads">{recent.map((l) => <LeadRow key={l.id} lead={l} />)}</div>
        ) : (
          <div className="empty"><h3>No cards yet</h3><p>Meet someone, then tap Scan a lead. It takes about ten seconds.</p></div>
        )}
      </main>
    </>
  )
}
