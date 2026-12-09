import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BarChart3, CalendarDays, LayoutGrid, LogOut, ScanLine, Settings, Star, Trash2 } from 'lucide-react'
import { eventStatus, useStore } from '../services/store'
import { Brand, initials } from './ui'
import FollowUpSheet from './FollowUpSheet'

export default function AppShell() {
  const { user, ready, eventLeads, activeEvent, signOut, trash } = useStore()
  const loc = useLocation()
  const nav = useNavigate()
  if (!ready) return <div className="app" aria-busy="true" />
  if (!user) return <Navigate to="/signin" replace state={{ from: loc.pathname }} />

  const toCall = eventLeads.filter((l) => l.priority && !l.called).length
  const total = eventLeads.length
  const isCapture = loc.pathname.startsWith('/app/scan')
  const showHeader = !isCapture && !/^\/app\/leads\/.+/.test(loc.pathname)
  const hot = eventLeads.filter((l) => l.priority).length
  const live = activeEvent && eventStatus(activeEvent) === 'live'
  const date = activeEvent ? new Date(`${activeEvent.date}T00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''

  return (
    <div className="app">
      <FollowUpSheet />
      <aside className="side" aria-label="Main">
        <Brand to="/app" />
        <NavLink to="/app/scan" className="btn btn-primary"><ScanLine size={20} /> Scan a lead</NavLink>
        <NavLink to="/app" end className="side-link"><CalendarDays size={20} /> Today's event</NavLink>
        <NavLink to="/app/priority" className="side-link"><Star size={20} /> Call first{toCall > 0 && <span className="count">{toCall}</span>}</NavLink>
        <NavLink to="/app/leads" className="side-link"><LayoutGrid size={20} /> All cards<span style={{ marginLeft: 'auto', fontSize: 13 }}>{total}</span></NavLink>
        <NavLink to="/app/dashboard" className="side-link"><BarChart3 size={20} /> Dashboard</NavLink>
        <NavLink to="/app/settings" className="side-link"><Settings size={20} /> Event & Sheets</NavLink>
        {trash.length > 0 && <NavLink to="/app/trash" className="side-link"><Trash2 size={20} /> Trash<span style={{ marginLeft: 'auto', fontSize: 13 }}>{trash.length}</span></NavLink>}
        <div className="side-foot">
          <div className="avatar" style={{ width: 36, height: 36, borderRadius: 8, fontSize: 13 }}>{initials(user.name)}</div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{user.name}</div>
            <div style={{ fontSize: 12, color: 'var(--muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
          </div>
          <button className="icon-btn" aria-label="Sign out" onClick={async () => { await signOut(); nav('/') }}><LogOut size={18} /></button>
        </div>
      </aside>

      <div>
        {showHeader && (
          <header className="event-head">
            {activeEvent ? (
              <>
                <h1 className="event-head-title">
                  <span className="ev-name">{activeEvent.name}</span>
                  <span className="ev-when"><span className="ev-dash" aria-hidden="true">–</span>{date}</span>
                </h1>
                <div className="event-head-sub">
                  {live && <span className="chip live"><i className="live-dot" />Live</span>}
                  <NavLink to="/app/leads" className="chip">{total} {total === 1 ? 'card' : 'cards'} collected</NavLink>
                  <NavLink to="/app/priority" className="chip hot">{hot} to call first</NavLink>
                </div>
              </>
            ) : (
              <>
                <h1 className="event-head-title"><span className="ev-name">No event yet</span></h1>
                <div className="event-head-sub"><NavLink to="/app/settings" className="chip">Set up your event</NavLink></div>
              </>
            )}
          </header>
        )}
        <Outlet />
      </div>

      {!isCapture && (
        <nav className="tabbar" aria-label="Main">
          <NavLink to="/app" end className="tab"><CalendarDays size={22} />Event</NavLink>
          <NavLink to="/app/priority" className="tab"><Star size={22} />Call first{toCall > 0 && <span className="tab-badge">{toCall}</span>}</NavLink>
          <NavLink to="/app/scan" className="tab" aria-label="Scan a lead"><span className="tab-scan"><ScanLine size={26} /></span></NavLink>
          <NavLink to="/app/leads" className="tab"><LayoutGrid size={22} />All cards</NavLink>
          <NavLink to="/app/settings" className="tab"><Settings size={22} />Sheets</NavLink>
        </nav>
      )}
    </div>
  )
}
