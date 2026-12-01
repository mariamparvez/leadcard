import { useState } from 'react'
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom'
import { ArrowLeft, Briefcase, Building2, Check, Globe, Mail, MessageCircle, Pencil, Phone, StickyNote } from 'lucide-react'
import LeadEditForm from '../../components/LeadEditForm'
import { useStore } from '../../services/store'
import { Avatar, useToast } from '../../components/ui'

export default function LeadDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { leads, updateLead, removeLead, openFollowUp } = useStore()
  const lead = leads.find((l) => l.id === id)
  const [params] = useSearchParams()
  const [editing, setEditing] = useState(params.get('edit') === '1')

  if (!lead) {
    return (
      <main className="app-main" style={{ paddingTop: 24 }}>
        <div className="empty"><h3>This lead was deleted</h3><p>It’s no longer in your list.</p><Link className="btn btn-primary" to="/app/leads">Back to All cards</Link></div>
      </main>
    )
  }

  const tel = lead.phone.replace(/\s/g, '')
  const rows = [
    { icon: Building2, k: 'Company', v: lead.company },
    { icon: Briefcase, k: 'Role', v: lead.role },
    { icon: Phone, k: 'Phone', v: lead.phone, href: `tel:${tel}` },
    { icon: Mail, k: 'Email', v: lead.email, href: `mailto:${lead.email}` },
    { icon: Globe, k: 'Website', v: lead.website, href: lead.website ? `https://${lead.website.replace(/^https?:\/\//, '')}` : undefined },
    { icon: StickyNote, k: 'Notes', v: lead.notes },
  ].filter((r) => r.v)

  return (
    <>
      <header className="app-top">
        <button className="icon-btn" onClick={() => nav(-1)} aria-label="Back"><ArrowLeft size={22} /></button>
        {!editing ? <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Edit details"><Pencil size={20} /></button> : <span />}
      </header>
      <main className="app-main">
        <div className="detail-head">
          <Avatar lead={lead} size="lg" />
          <div>
            <h1>{lead.name}</h1>
            <p>{[lead.role, lead.company].filter(Boolean).join(', ')}</p>
          </div>
        </div>

        <div className="detail-actions">
          {lead.phone ? <a className="btn btn-primary" href={`tel:${tel}`}><Phone size={18} /> Call</a> : <span />}
          <button className="btn btn-ghost" onClick={() => { updateLead(lead.id, { called: !lead.called }); toast(lead.called ? 'Marked as not called' : 'Marked as called') }}>
            <Check size={18} /> {lead.called ? 'Called' : 'Mark as called'}
          </button>
        </div>

        <div className="fu-record" role="group" aria-label="Follow-up record">
          <label>
            <input type="checkbox" checked={!!lead.emailedAt} onChange={(e) => updateLead(lead.id, { emailedAt: e.target.checked ? Date.now() : 0 })} />
            Email sent
            <small>{lead.emailedAt ? stamp(lead.emailedAt) : 'Not yet'}</small>
          </label>
          <label>
            <input type="checkbox" checked={!!lead.whatsappedAt} onChange={(e) => updateLead(lead.id, { whatsappedAt: e.target.checked ? Date.now() : 0 })} />
            WhatsApp sent
            <small>{lead.whatsappedAt ? stamp(lead.whatsappedAt) : 'Not yet'}</small>
          </label>
          {lead.meetAt ? (
            <a className="fu-meet-row" href={lead.meetLink} target="_blank" rel="noreferrer">Google Meet · {stamp(lead.meetAt)}</a>
          ) : null}
        </div>

        {(lead.phone || lead.email) && (
          <button className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', marginBottom: 12 }} onClick={() => openFollowUp(lead.id)}>
            <MessageCircle size={18} /> {lead.followedUpAt ? 'Follow up again' : 'Send a follow-up'}
          </button>
        )}

        <label className="prio-toggle" style={{ marginBottom: 14 }}>
          <input type="checkbox" checked={lead.priority} onChange={(e) => {
            updateLead(lead.id, { priority: e.target.checked })
            if (e.target.checked && (lead.phone || lead.email)) openFollowUp(lead.id)
          }} />
          <span><b>Call first</b><span>Highlighted in yellow and kept at the top of every list.</span></span>
        </label>

        {editing ? (
          <LeadEditForm lead={lead} onDone={(saved) => { setEditing(false); if (saved) toast('Card updated') }} />
        ) : (
        <div className="info">
          {rows.map(({ icon: I, k, v, href }) => (
            <div className="info-row" key={k}>
              <I size={20} />
              <div style={{ minWidth: 0 }}>
                <div className="k">{k}</div>
                {href ? <a className="v" href={href} target={k === 'Website' ? '_blank' : undefined} rel="noreferrer">{v}</a> : <div className="v">{v}</div>}
              </div>
            </div>
          ))}
        </div>
        )}

        <div className="section-label">Photos</div>
        <div className="photos">
          {[['Selfie', lead.selfie], ['Card front', lead.cardFront], ['Card back', lead.cardBack]].map(([label, src]) => (
            <div className="photo" key={label}>{src ? <img src={src} alt={label} /> : `No ${label!.toLowerCase()}`}</div>
          ))}
        </div>

        <p className="fine" style={{ marginTop: 18 }}>Met {new Date(lead.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
        <button className="danger-link" onClick={() => {
          if (window.confirm(`Delete ${lead.name}? This can’t be undone.`)) { removeLead(lead.id); toast('Lead deleted'); nav('/app/leads') }
        }}>Delete lead</button>
      </main>
    </>
  )
}

const stamp = (t: number) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
