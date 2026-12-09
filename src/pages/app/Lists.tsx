import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Send, Trash2, RotateCcw } from 'lucide-react'
import { useStore } from '../../services/store'
import { LeadRow, useToast } from '../../components/ui'
import BatchFollowUp from '../../components/BatchFollowUp'
import type { Lead } from '../../services/types'

export const notFollowedUp = (l: Lead) => !l.emailedAt && !l.whatsappedAt && !l.meetAt

function useSelection() {
  const [on, setOn] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const stop = () => { setOn(false); setSel([]) }
  return { on, setOn, sel, setSel, toggle, stop }
}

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
  const waiting = hot.filter(notFollowedUp)
  const [batch, setBatch] = useState<string[] | null>(null)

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
          {waiting.length > 0 && (
            <button className="btn btn-primary" onClick={() => setBatch(waiting.map((l) => l.id))}>
              <Send size={18} /> Follow up with {waiting.length} {waiting.length === 1 ? 'person' : 'people'}
            </button>
          )}
        </div>
        {batch && <BatchFollowUp ids={batch} onClose={() => setBatch(null)} />}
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

type Filter = 'all' | 'hot' | 'todo' | 'done'
const FILTERS: [Filter, string][] = [['all', 'All'], ['hot', 'Call first'], ['todo', 'Not followed up'], ['done', 'Followed up']]

export function AllCards() {
  const { eventLeads, trash, moveToTrash } = useStore()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filter>('all')
  const pick = useSelection()
  const [batch, setBatch] = useState<string[] | null>(null)
  const searched = useFiltered(eventLeads, q)
  const list = searched.filter((l) => f === 'all' || (f === 'hot' ? l.priority : f === 'todo' ? notFollowedUp(l) : !notFollowedUp(l)))
  const hot = list.filter((l) => l.priority).sort((a, b) => a.createdAt - b.createdAt)
  const rest = list.filter((l) => !l.priority).sort((a, b) => b.createdAt - a.createdAt)
  const row = (l: Lead) => <LeadRow key={l.id} lead={l} {...(pick.on ? { selected: pick.sel.includes(l.id), onToggle: pick.toggle } : {})} />
  const allPicked = list.length > 0 && list.every((l) => pick.sel.includes(l.id))

  return (
    <>
      <main className={`app-main ${pick.on ? 'has-bulkbar' : ''}`}>
        <div className="page-head">
          <div>
            <h2 className="page-title">All cards</h2>
            {trash.length > 0 && <p className="page-sub"><Link to="/app/trash" className="quiet-link">Trash ({trash.length})</Link></p>}
          </div>
          {eventLeads.length > 0 && (pick.on
            ? <button className="btn btn-ghost" onClick={() => pick.setSel(allPicked ? [] : list.map((l) => l.id))}>{allPicked ? 'Clear all' : `Select all ${list.length}`}</button>
            : <button className="btn btn-ghost" onClick={() => pick.setOn(true)}>Select</button>)}
        </div>
        {eventLeads.length > 0 && <SearchBox q={q} setQ={setQ} />}
        {eventLeads.length > 0 && (
          <div className="filter-row" role="group" aria-label="Show">
            {FILTERS.map(([k, label]) => (
              <button key={k} type="button" className={`fu-chip ${f === k ? 'on' : ''}`} aria-pressed={f === k} onClick={() => setF(k)}>{label}</button>
            ))}
          </div>
        )}
        {eventLeads.length === 0 ? (
          <div className="empty">
            <h3>No cards yet</h3>
            <p>Every card you scan at this event will be listed here.</p>
            <Link to="/app/scan" className="btn btn-primary">Scan a lead</Link>
          </div>
        ) : list.length === 0 ? (
          <div className="empty"><h3>No matches</h3><p>{q ? `Nothing matches “${q}”. Try a first name or company.` : 'No cards in this view yet.'}</p></div>
        ) : (
          <>
            {hot.length > 0 && <div className="leads">{hot.map(row)}</div>}
            {hot.length > 0 && rest.length > 0 && <div className="divider-label">Everyone else</div>}
            {rest.length > 0 && <div className="leads">{rest.map(row)}</div>}
          </>
        )}
      </main>
      {pick.on && (
        <div className="bulkbar" role="toolbar" aria-label="Selected cards">
          <span className="bulk-count">{pick.sel.length} selected</span>
          <button className="btn btn-primary" disabled={!pick.sel.length} onClick={() => setBatch(pick.sel)}><Send size={18} /> Follow up</button>
          <button className="btn btn-ghost" disabled={!pick.sel.length} onClick={() => {
            const n = pick.sel.length
            moveToTrash(pick.sel); pick.stop()
            toast(`${n} ${n === 1 ? 'card' : 'cards'} moved to Trash`)
          }}><Trash2 size={18} /> Move to Trash</button>
          <button className="btn btn-ghost" onClick={pick.stop}>Cancel</button>
        </div>
      )}
      {batch && <BatchFollowUp ids={batch} onClose={() => { setBatch(null); pick.stop() }} />}
    </>
  )
}

export function Trash() {
  const { trash, restore, deleteForever, events } = useStore()
  const toast = useToast()
  const pick = useSelection()
  const [busy, setBusy] = useState(false)
  const evName = (id: string) => events.find((e) => e.id === id)?.name ?? 'Deleted event'
  const ids = pick.sel.length ? pick.sel : trash.map((l) => l.id)
  const what = pick.sel.length ? `${ids.length} selected` : `all ${ids.length}`

  return (
    <main className="app-main">
      <div className="page-head">
        <div>
          <h2 className="page-title">Trash</h2>
          <p className="page-sub">Restore a card any time. Cards here still count towards your free plan until you delete them for good.</p>
        </div>
      </div>
      {trash.length === 0 ? (
        <div className="empty"><h3>Trash is empty</h3><p>Cards you move to Trash wait here until you restore them or delete them for good.</p><Link to="/app/leads" className="btn btn-ghost">Back to all cards</Link></div>
      ) : (
        <>
          <div className="trash-actions">
            <button className="btn btn-ghost" onClick={() => { restore(ids); toast(`Restored ${ids.length} ${ids.length === 1 ? 'card' : 'cards'}`); pick.setSel([]) }}><RotateCcw size={18} /> Restore {what}</button>
            <button className="btn btn-ghost danger" disabled={busy} onClick={async () => {
              if (!window.confirm(`Delete ${what} ${ids.length === 1 ? 'card' : 'cards'} for good? Photos, notes and follow-up records go too. This can't be undone.`)) return
              setBusy(true)
              try { await deleteForever(ids); toast(`Deleted ${ids.length} for good`); pick.setSel([]) }
              catch { toast('Some cards could not be deleted. Check your connection and try again.') }
              setBusy(false)
            }}><Trash2 size={18} /> {busy ? 'Deleting…' : `Delete ${what} for good`}</button>
          </div>
          <div className="leads">
            {trash.map((l) => (
              <LeadRow key={l.id} lead={l} selected={pick.sel.includes(l.id)} onToggle={pick.toggle}
                sub={`${evName(l.eventId)}, moved to Trash ${new Date(l.deletedAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`} />
            ))}
          </div>
        </>
      )}
    </main>
  )
}
