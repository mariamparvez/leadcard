import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { useStore } from '../../services/store'
import { LeadRow } from '../../components/ui'
import type { Lead } from '../../services/types'

function useFiltered(leads: Lead[], q: string) {
  return useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return leads
    return leads.filter((l) => [l.name, l.company, l.role, l.phone, l.email, l.notes].join(' ').toLowerCase().includes(s))
  }, [leads, q])
}

function SearchBox({ q, setQ }: { q: string; setQ: (v: string) => void }) {
  return (
    <div className="search">
      <Search size={20} />
      <label className="sr-only" htmlFor="q">Search leads</label>
      <input id="q" type="search" placeholder="Search name, company or notes" value={q} onChange={(e) => setQ(e.target.value)} />
    </div>
  )
}

export function Priority() {
  const { eventLeads } = useStore()
  const hot = eventLeads.filter((l) => l.priority).sort((a, b) => Number(a.called) - Number(b.called) || a.createdAt - b.createdAt)
  const toCall = hot.filter((l) => !l.called).length

  return (
    <>
      <main className="app-main">
        <div className="page-head">
          <div>
            <h2 className="page-title">Call first</h2>
            {hot.length > 0 && <p className="page-sub">{toCall ? `${toCall} still to call` : 'Everyone here has been called.'}</p>}
            {hot.length > 0 && (
              <div className="fu-stats" aria-label="Follow-ups sent">
                <span>✓ Email {hot.filter((l) => l.emailedAt).length} of {hot.length}</span>
                <span>✓ WhatsApp {hot.filter((l) => l.whatsappedAt).length} of {hot.length}</span>
                <span>Meet {hot.filter((l) => l.meetAt).length} of {hot.length}</span>
              </div>
            )}
          </div>
        </div>
        {hot.length ? (
          <div className="leads">{hot.map((l) => <LeadRow key={l.id} lead={l} />)}</div>
        ) : (
          <div className="empty">
            <h3>No call-first leads yet</h3>
            <p>When you save a lead, tick Call first. They’ll show up here, highlighted in yellow.</p>
            <Link to="/app/scan" className="btn btn-primary">Scan a lead</Link>
          </div>
        )}
      </main>
    </>
  )
}

export function AllCards() {
  const { eventLeads } = useStore()
  const [q, setQ] = useState('')
  const list = useFiltered(eventLeads, q)
  const hot = list.filter((l) => l.priority).sort((a, b) => a.createdAt - b.createdAt)
  const rest = list.filter((l) => !l.priority).sort((a, b) => b.createdAt - a.createdAt)

  return (
    <>
      <main className="app-main">
        <div className="page-head">
          <div>
            <h2 className="page-title">All cards</h2>
          </div>
        </div>
        {eventLeads.length > 0 && <SearchBox q={q} setQ={setQ} />}
        {eventLeads.length === 0 ? (
          <div className="empty">
            <h3>No cards yet</h3>
            <p>Every card you scan at this event will be listed here.</p>
            <Link to="/app/scan" className="btn btn-primary">Scan a lead</Link>
          </div>
        ) : list.length === 0 ? (
          <div className="empty"><h3>No matches</h3><p>Nothing matches “{q}”. Try a first name or company.</p></div>
        ) : (
          <>
            {hot.length > 0 && <div className="leads">{hot.map((l) => <LeadRow key={l.id} lead={l} />)}</div>}
            {hot.length > 0 && rest.length > 0 && <div className="divider-label">Everyone else</div>}
            {rest.length > 0 && <div className="leads">{rest.map((l) => <LeadRow key={l.id} lead={l} />)}</div>}
          </>
        )}
      </main>
    </>
  )
}
