import { useState } from 'react'
import type { Lead } from '../services/types'
import { useStore } from '../services/store'
import { findDuplicate, matchedText } from '../services/duplicates'

type Editable = Pick<Lead, 'name' | 'company' | 'role' | 'phone' | 'email' | 'website' | 'notes'>

/** Edit a saved card's details. Won't save a phone or email that another card already has. */
export default function LeadEditForm({ lead, onDone, idPrefix = 'e' }: { lead: Lead; onDone: (saved: boolean) => void; idPrefix?: string }) {
  const { leads, updateLead } = useStore()
  const [f, setF] = useState<Editable>({
    name: lead.name, company: lead.company, role: lead.role, phone: lead.phone, email: lead.email, website: lead.website, notes: lead.notes,
  })
  const set = (k: keyof Editable) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const dup = findDuplicate(leads, f, lead.id)
  const id = (k: string) => `${idPrefix}-${k}`

  return (
    <form className="form lead-edit" onSubmit={(e) => {
      e.preventDefault()
      if (dup || !f.name.trim()) return
      const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v).trim()])) as Editable
      updateLead(lead.id, clean)
      onDone(true)
    }}>
      <div className="field"><label htmlFor={id('name')}>Name</label><input id={id('name')} maxLength={120} value={f.name} onChange={set('name')} required /></div>
      <div className="two">
        <div className="field"><label htmlFor={id('co')}>Company</label><input id={id('co')} maxLength={160} value={f.company} onChange={set('company')} /></div>
        <div className="field"><label htmlFor={id('role')}>Role</label><input id={id('role')} maxLength={120} value={f.role} onChange={set('role')} /></div>
      </div>
      <div className="two">
        <div className="field"><label htmlFor={id('ph')}>Phone</label><input id={id('ph')} type="tel" maxLength={40} value={f.phone} onChange={set('phone')} /></div>
        <div className="field"><label htmlFor={id('em')}>Email</label><input id={id('em')} type="email" maxLength={160} value={f.email} onChange={set('email')} /></div>
      </div>
      <div className="field"><label htmlFor={id('web')}>Website</label><input id={id('web')} maxLength={160} value={f.website} onChange={set('website')} /></div>
      <div className="field"><label htmlFor={id('notes')}>Notes</label><textarea id={id('notes')} rows={3} maxLength={2000} value={f.notes} onChange={set('notes')} /></div>
      {dup && <p className="dup-inline" role="alert">This {matchedText(dup.on)} {dup.on.length === 2 ? 'are' : 'is'} already on {dup.lead.name || 'another'}’s card.</p>}
      <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn btn-primary" type="submit" disabled={!!dup}>Save changes</button>
        <button className="btn btn-ghost" type="button" onClick={() => onDone(false)}>Cancel</button>
      </div>
    </form>
  )
}
