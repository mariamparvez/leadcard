import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, Send } from 'lucide-react'
import { useStore } from '../../services/store'
import { sendReportToSheet, totals } from '../../services/sheets'
import { LeadRow, useToast } from '../../components/ui'
import BatchFollowUp from '../../components/BatchFollowUp'
import { notFollowedUp } from './Lists'

const KEY = (uid: string) => `leadcard.report.${uid}`

/** Every contact across every event: how many were called and followed up, and who still needs a message. */
export default function Dashboard() {
  const { leads, events, user, trash } = useStore()
  const toast = useToast()
  const [eventId, setEventId] = useState('all')
  const [batch, setBatch] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState(() => { try { return localStorage.getItem(KEY(user?.uid ?? '')) ?? '' } catch { return '' } })

  const scoped = useMemo(() => (eventId === 'all' ? leads : leads.filter((l) => l.eventId === eventId)), [leads, eventId])
  const t = useMemo(() => totals(scoped), [scoped])
  const waiting = useMemo(() => scoped.filter(notFollowedUp).sort((a, b) => Number(b.priority) - Number(a.priority) || a.createdAt - b.createdAt), [scoped])
  const evName = (id: string) => events.find((e) => e.id === id)?.name ?? ''
  const pct = (n: number) => (t.cards ? Math.round((n / t.cards) * 100) : 0)

  const stats: [string, number, string?][] = [
    ['Cards', t.cards],
    ['Call first', t.callFirst],
    ['Called', t.called, `${pct(t.called)}%`],
    ['Followed up', t.followedUp, `${pct(t.followedUp)}%`],
    ['Email sent', t.emailed],
    ['WhatsApp sent', t.whatsapped],
    ['Meets booked', t.meets],
    ['Still to follow up', t.cards - t.followedUp],
  ]

  return (
    <main className="app-main">
      <div className="page-head">
        <div>
          <h2 className="page-title">Dashboard</h2>
          <p className="page-sub">{leads.length} {leads.length === 1 ? 'contact' : 'contacts'} from {events.length} {events.length === 1 ? 'event' : 'events'}</p>
        </div>
        <div className="field" style={{ margin: 0, minWidth: 200 }}>
          <label className="sr-only" htmlFor="dash-ev">Event</label>
          <select id="dash-ev" value={eventId} onChange={(e) => setEventId(e.target.value)}>
            <option value="all">All events</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
      </div>

      <section className="dash-stats" aria-label="Totals">
        {stats.map(([label, n, extra]) => (
          <div key={label} className="dash-stat"><b>{n}</b><span>{label}{extra ? <em> {extra}</em> : null}</span></div>
        ))}
      </section>

      <div className="sheet-banner" style={{ marginTop: 14 }}>
        <div className="row">
          <span className="sheets-ic"><FileSpreadsheet size={22} /></span>
          <div>
            <b>Google Sheets report</b>
            <p>Three tabs in your own Drive: Dashboard, Cards and Events. Every event and every card, with what you've sent.</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={busy || !leads.length} onClick={async () => {
            setBusy(true)
            try {
              const u = await sendReportToSheet(events, leads, url || undefined)
              setUrl(u); try { localStorage.setItem(KEY(user?.uid ?? ''), u) } catch { /* private mode */ }
              toast('Report sent to Google Sheets')
            } catch (e) { toast(e instanceof Error ? e.message : 'Could not send the report') }
            setBusy(false)
          }}>{busy ? 'Sending…' : url ? 'Update the report' : 'Send report to Google Sheets'}</button>
          {url && <a className="btn btn-ghost" href={url} target="_blank" rel="noreferrer">Open the Sheet</a>}
        </div>
      </div>

      <div className="section-label">
        <span>Still to follow up ({waiting.length})</span>
        {waiting.length > 0 && <button className="link-btn" onClick={() => setBatch(waiting.map((l) => l.id))}><Send size={14} /> Follow up with all</button>}
      </div>
      {waiting.length ? (
        <div className="leads">{waiting.slice(0, 50).map((l) => <LeadRow key={l.id} lead={l} sub={evName(l.eventId) || undefined} />)}</div>
      ) : (
        <div className="empty"><h3>Everyone's had a follow-up</h3><p>New cards you scan will show up here until you email or WhatsApp them.</p></div>
      )}
      {waiting.length > 50 && <p className="page-sub" style={{ marginTop: 8 }}>Showing 50 of {waiting.length}. Use Follow up with all to reach everyone.</p>}
      {trash.length > 0 && <p className="page-sub" style={{ marginTop: 16 }}><Link to="/app/trash" className="quiet-link">Trash ({trash.length})</Link></p>}
      {batch && <BatchFollowUp ids={batch} onClose={() => setBatch(null)} />}
    </main>
  )
}
